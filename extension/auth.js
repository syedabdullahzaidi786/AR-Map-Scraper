(function () {
  "use strict";

  var SESSION_KEY = "arDevsSsoSession";
  var config = window.AR_MAP_AUTH_CONFIG || {};
  var authTabId = null;

  function setStatus(text) {
    var status = document.getElementById("authStatus");
    if (status) status.textContent = text || "";
  }

  function showDashboard(user) {
    var welcome = document.getElementById("welcomePage");
    var dashboard = document.getElementById("dashboard");
    if (welcome) welcome.classList.add("hidden");
    if (dashboard) dashboard.hidden = false;
    var name = document.getElementById("signedInName");
    if (name) name.textContent = user && (user.name || user.email) ? (user.name || user.email) : "";
  }

  function showWelcome() {
    var welcome = document.getElementById("welcomePage");
    var dashboard = document.getElementById("dashboard");
    if (welcome) welcome.classList.remove("hidden");
    if (dashboard) dashboard.hidden = true;
  }

  function configured() {
    return config.ssoUrl &&
      config.ssoUrl.indexOf("YOUR_") !== 0 &&
      config.allowedOrigin === "https://ar-devs-sso.vercel.app" &&
      config.ssoUrl === config.allowedOrigin;
  }

  function ssoUrl(path) {
    return config.ssoUrl.replace(/\/$/, "") + path;
  }

  function getSession() {
    return fetch(ssoUrl("/api/auth/get-session"), {
      credentials: "include",
      cache: "no-store"
    }).then(function (response) {
      if (!response.ok) throw new Error("SSO session check failed (" + response.status + ")");
      return response.json();
    });
  }

  function saveAndShow(session) {
    if (!session || !session.user) return false;
    chrome.storage.local.set({
      [SESSION_KEY]: {
        user: session.user,
        checkedAt: Date.now()
      }
    }, function () {
      showDashboard(session.user);
      renderProfile(session.user);
    });
    return true;
  }

  function displayValue(value) {
    if (value === undefined || value === null || value === "") return "Not set";
    return String(value);
  }

  function renderProfile(user) {
    if (!user) return;
    var name = document.getElementById("profileName");
    var email = document.getElementById("profileEmail");
    var avatar = document.getElementById("profileAvatar");
    var experience = document.getElementById("profileExperience");
    var platform = document.getElementById("profilePlatform");
    var purpose = document.getElementById("profilePurpose");
    var onboarding = document.getElementById("profileOnboarding");
    if (name) name.textContent = displayValue(user.name);
    if (email) email.textContent = displayValue(user.email);
    if (experience) experience.textContent = displayValue(user.experienceLevel);
    if (platform) platform.textContent = displayValue(user.accessPlatform);
    if (purpose) purpose.textContent = displayValue(user.primaryPurpose);
    if (onboarding) onboarding.textContent = user.onboardingDone === true ? "Completed" : (user.onboardingDone === false ? "Pending" : "Not set");
    if (avatar) {
      avatar.textContent = "";
      if (user.image) {
        try {
          var imageUrl = new URL(user.image);
          if (imageUrl.protocol === "https:") {
            var image = document.createElement("img");
            image.src = imageUrl.toString();
            image.referrerPolicy = "no-referrer";
            image.alt = displayValue(user.name);
            avatar.appendChild(image);
          } else {
            avatar.textContent = displayValue(user.name).charAt(0).toUpperCase() || "?";
          }
        } catch (_) {
          avatar.textContent = displayValue(user.name).charAt(0).toUpperCase() || "?";
        }
      } else {
        avatar.textContent = displayValue(user.name).charAt(0).toUpperCase() || "?";
      }
    }
  }

  function openProfile() {
    var panel = document.getElementById("profilePanel");
    if (!panel) return;
    panel.hidden = false;
    getSession().then(function (session) {
      if (session && session.user) {
        saveAndShow(session);
        setStatus("");
      } else {
        setStatus("AR-Devs-SSO profile is unavailable.");
      }
    }).catch(function () {
      setStatus("Could not refresh AR-Devs-SSO profile.");
    });
  }

  function clearProfile() {
    ["profileName", "profileEmail", "profileExperience", "profilePlatform", "profilePurpose", "profileOnboarding"].forEach(function (id) {
      var field = document.getElementById(id);
      if (field) field.textContent = id === "profileName" || id === "profileEmail" ? "-" : "Not set";
    });
    var avatar = document.getElementById("profileAvatar");
    if (avatar) avatar.textContent = "?";
  }

  function restoreSession() {
    if (!configured()) {
      showWelcome();
      setStatus("Update auth-config.js with the AR-Devs-SSO URL.");
      return;
    }

    getSession().then(function (session) {
      if (session && session.user) saveAndShow(session);
      else {
        chrome.storage.local.remove(SESSION_KEY);
        showWelcome();
      }
    }).catch(function () {
      chrome.storage.local.remove(SESSION_KEY);
      showWelcome();
      setStatus("Could not verify SSO session. Open Sign in to try again.");
    });
  }

  function googleSignIn() {
    if (!configured()) {
      setStatus("Update auth-config.js with the AR-Devs-SSO URL.");
      return;
    }

    setStatus("Opening AR-Devs-SSO...");
    chrome.tabs.create({ url: ssoUrl("/") }, function (tab) {
      authTabId = tab && tab.id;
      setStatus("Sign in in the opened tab, then return here.");
    });

    var attempts = 0;
    var timer = setInterval(function () {
      attempts++;
      getSession().then(function (session) {
        if (session && session.user) {
          clearInterval(timer);
          saveAndShow(session);
          setStatus("");
          if (authTabId !== null) chrome.tabs.remove(authTabId);
          authTabId = null;
        }
      }).catch(function () {});

      if (attempts >= 120) {
        clearInterval(timer);
        setStatus("Sign-in is not complete yet. Open AR-Devs-SSO and try again.");
      }
    }, 1000);
  }

  function revokeSessionInSsoTab() {
    return new Promise(function (resolve) {
      if (!chrome.tabs || !chrome.scripting) return resolve();
      chrome.tabs.create({ url: ssoUrl("/"), active: false }, function (tab) {
        if (chrome.runtime.lastError || !tab || tab.id === undefined) return resolve();
        var tabId = tab.id;
        var finished = false;
        var finish = function () {
          if (finished) return;
          finished = true;
          chrome.tabs.onUpdated.removeListener(onUpdated);
          chrome.tabs.remove(tabId, function () { resolve(); });
        };
        var onUpdated = function (updatedTabId, changeInfo) {
          if (updatedTabId !== tabId || changeInfo.status !== "complete" || finished) return;
          chrome.scripting.executeScript({
            target: { tabId: tabId },
            func: function () {
              return fetch(location.origin + "/api/auth/sign-out", {
                method: "POST",
                credentials: "include",
                headers: { "content-type": "application/json" },
                body: "{}"
              }).then(function (response) { return response.status; }).catch(function () { return 0; });
            }
          }, function () {
            setTimeout(finish, 300);
          });
        };
        chrome.tabs.onUpdated.addListener(onUpdated);
        setTimeout(function () {
          if (!finished) finish();
        }, 10000);
      });
    });
  }

  function clearSsoCookies() {
    return new Promise(function (resolve) {
      if (!chrome.cookies) return resolve();
      chrome.cookies.getAll({ url: ssoUrl("/") }, function (cookies) {
        if (!cookies || !cookies.length) return resolve();
        var pending = cookies.length;
        cookies.forEach(function (cookie) {
          var details = {
            url: "https://" + (cookie.domain || "").replace(/^\./, "") + (cookie.path || "/"),
            name: cookie.name,
            storeId: cookie.storeId
          };
          if (cookie.partitionKey) details.partitionKey = cookie.partitionKey;
          chrome.cookies.remove(details, function () {
            pending--;
            if (!pending) resolve();
          });
        });
      });
    });
  }

  function signOut() {
    if (!configured()) return;
    setStatus("Signing out...");
    revokeSessionInSsoTab().finally(function () {
      clearSsoCookies().finally(function () {
        chrome.storage.local.remove(SESSION_KEY, function () {
          chrome.storage.local.remove("arDevsSsoSession", function () {
            var panel = document.getElementById("profilePanel");
            if (panel) panel.hidden = true;
            clearProfile();
            showWelcome();
            setStatus("Signed out successfully.");
          });
        });
      });
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    var signIn = document.getElementById("googleSignIn");
    var signOutButton = document.getElementById("signOutButton");
    var profileButton = document.getElementById("profileButton");
    var profileClose = document.getElementById("profileClose");
    var logoutModal = document.getElementById("logoutModal");
    var logoutCancel = document.getElementById("logoutCancel");
    var logoutConfirm = document.getElementById("logoutConfirm");
    if (signIn) signIn.addEventListener("click", googleSignIn);
    if (signOutButton) signOutButton.addEventListener("click", function () {
      if (logoutModal) {
        logoutModal.hidden = false;
        if (logoutCancel) logoutCancel.focus();
      }
    });
    if (logoutCancel) logoutCancel.addEventListener("click", function () {
      if (logoutModal) logoutModal.hidden = true;
      if (signOutButton) signOutButton.focus();
    });
    if (logoutConfirm) logoutConfirm.addEventListener("click", function () {
      if (logoutModal) logoutModal.hidden = true;
      signOut();
    });
    if (logoutModal) logoutModal.addEventListener("click", function (event) {
      if (event.target === logoutModal) {
        logoutModal.hidden = true;
        if (signOutButton) signOutButton.focus();
      }
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && logoutModal && !logoutModal.hidden) {
        logoutModal.hidden = true;
        if (signOutButton) signOutButton.focus();
      }
    });
    if (profileButton) profileButton.addEventListener("click", openProfile);
    if (profileClose) profileClose.addEventListener("click", function () {
      document.getElementById("profilePanel").hidden = true;
    });
    restoreSession();
  });
})();
