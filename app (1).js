// SDT sign-in logic. The session token lives in memory only: never in localStorage,
// sessionStorage, cookies set by this page, or the URL.
(function () {
  const AUTH = window.SDT_CONFIG.AUTH_BASE_URL;
  const API = window.SDT_CONFIG.API_BASE_URL;

  // In-memory only. Cleared when the page is closed or reloaded.
  let accessToken = null;
  let pendingEmail = null;

  const $ = (id) => document.getElementById(id);

  function show(message, kind) {
    const box = $("message");
    box.textContent = message;
    box.className = "message " + (kind === "ok" ? "ok" : "error");
    box.classList.remove("hidden");
  }
  function clearMessage() { $("message").classList.add("hidden"); }

  function setPanel(name) {
    $("form-signin").classList.toggle("hidden", name !== "signin");
    $("form-signup").classList.toggle("hidden", name !== "signup");
    $("form-verify").classList.toggle("hidden", name !== "verify");
    $("signed-in").classList.toggle("hidden", name !== "signed-in");
    const tabsVisible = name === "signin" || name === "signup";
    document.querySelector(".tabs").classList.toggle("hidden", !tabsVisible);
    $("tab-signin").setAttribute("aria-selected", String(name === "signin"));
    $("tab-signup").setAttribute("aria-selected", String(name === "signup"));
    clearMessage();
  }

  // Calls the Neon Auth service. Cookies are included so the session can be read.
  async function authCall(path, body, method) {
    const res = await fetch(AUTH + path, {
      method: method || "POST",
      credentials: "include",
      headers: body ? { "Content-Type": "application/json" } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
    let data = null;
    try { data = await res.json(); } catch { data = null; }
    return { ok: res.ok, status: res.status, data };
  }

  // Reads the session and keeps the JWT in memory for API calls.
  async function loadSession() {
    const res = await fetch(AUTH + "/get-session", { credentials: "include" });
    if (!res.ok) return false;
    const jwt = res.headers.get("set-auth-jwt");
    const data = await res.json().catch(() => null);
    if (!jwt || !data?.user) return false;
    accessToken = jwt;
    $("me-email").textContent = data.user.email;
    return true;
  }

  function friendlyError(result, fallback) {
    const code = result.data?.code || "";
    if (code.includes("INVALID") || result.status === 401) return "That email or password is not right.";
    if (code.includes("EXISTS") || result.status === 422) return "An account with that email may already exist. Try signing in.";
    if (result.status === 429) return "Too many attempts. Wait a few minutes and try again.";
    return fallback;
  }

  // Sign in
  $("form-signin").addEventListener("submit", async (event) => {
    event.preventDefault();
    const btn = $("btn-signin");
    btn.disabled = true;
    const email = $("si-email").value.trim();
    const result = await authCall("/sign-in/email", { email, password: $("si-password").value });
    btn.disabled = false;

    if (!result.ok) {
      if (result.data?.code?.includes("NOT_VERIFIED")) {
        pendingEmail = email;
        $("verify-email").textContent = email;
        setPanel("verify");
        return show("Please verify your email first. We have sent you a code.", "ok");
      }
      return show(friendlyError(result, "Sign-in did not work. Please try again."));
    }
    if (await loadSession()) {
      setPanel("signed-in");
      show("Signed in.", "ok");
    } else {
      show("Signed in, but the session could not be read. Please try again.");
    }
    $("si-password").value = "";
  });

  // Sign up. The age check is required, and a minor cannot create an account alone.
  $("form-signup").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!$("su-adult").checked) {
      return show("You must be 18 or older to create an account. A parent or guardian can set one up for you.");
    }
    const btn = $("btn-signup");
    btn.disabled = true;
    const email = $("su-email").value.trim();
    const result = await authCall("/sign-up/email", {
      email,
      password: $("su-password").value,
      name: $("su-name").value.trim(),
    });
    btn.disabled = false;
    $("su-password").value = "";

    if (!result.ok) {
      return show(friendlyError(result, "Account could not be created. Please try again."));
    }
    pendingEmail = email;
    $("verify-email").textContent = email;
    setPanel("verify");
    show("We have sent a 6-digit code to your email.", "ok");
  });

  // Verify the email code. The path follows Neon's email verification guide; confirm it before launch.
  $("form-verify").addEventListener("submit", async (event) => {
    event.preventDefault();
    const btn = $("btn-verify");
    btn.disabled = true;
    const result = await authCall("/email-otp/verify-email", {
      email: pendingEmail,
      otp: $("vf-code").value.trim(),
    });
    btn.disabled = false;
    if (!result.ok) {
      return show("That code is not right or has expired. Request a new code and try again.");
    }
    $("vf-code").value = "";
    if (await loadSession()) {
      setPanel("signed-in");
      show("Email verified. You are signed in.", "ok");
    } else {
      setPanel("signin");
      show("Email verified. Please sign in.", "ok");
    }
  });

  $("btn-resend").addEventListener("click", async () => {
    const result = await authCall("/email-otp/send-verification-otp", {
      email: pendingEmail,
      type: "email-verification",
    });
    show(result.ok ? "A new code has been sent." : "The code could not be sent. Try again in a minute.", result.ok ? "ok" : "error");
  });

  $("btn-signout").addEventListener("click", async () => {
    await authCall("/sign-out", {});
    accessToken = null;
    setPanel("signin");
    show("You have signed out.", "ok");
  });

  $("tab-signin").addEventListener("click", () => setPanel("signin"));
  $("tab-signup").addEventListener("click", () => setPanel("signup"));

  // Exposed for the rest of the app: calls the platform API with the in-memory token.
  window.sdtApi = {
    async get(path) { return request("GET", path); },
    async post(path, body) { return request("POST", path, body); },
    isSignedIn() { return Boolean(accessToken); },
  };

  async function request(method, path, body) {
    if (!accessToken) throw new Error("Not signed in.");
    const res = await fetch(API + path, {
      method,
      headers: {
        Authorization: "Bearer " + accessToken,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, data: await res.json().catch(() => null) };
  }

  // On load, check whether a session already exists.
  loadSession().then((signedIn) => setPanel(signedIn ? "signed-in" : "signin"))
               .catch(() => setPanel("signin"));
})();
