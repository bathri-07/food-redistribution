// assets/js/auth.js
window.App = window.App || {};

App.Auth = {
  getUser: () => {
    return App.currentUser;
  },

  logout: () => {
    if (firebase.auth) {
      firebase.auth().signOut().then(() => {
        window.location.href = 'index.html';
      });
    }
  },

  initAuth: (requiredRole = null, isPublicPage = false) => {
    firebase.auth().onAuthStateChanged(async (firebaseUser) => {
      if (App.isAuthenticating) return; 

      if (document.body) document.body.style.display = 'block';

      if (firebaseUser) {
        try {
          const doc = await db.collection('users').doc(firebaseUser.uid).get();
          if (doc.exists) {
            const userData = doc.data();
            App.currentUser = { ...userData, id: firebaseUser.uid };

            if (requiredRole && userData.role !== requiredRole) {
              App.UI.showToast('Unauthorized access.', 'error');
              setTimeout(() => { window.location.href = 'index.html'; }, 1000);
              return;
            }

            if (isPublicPage) {
              window.location.href = userData.role === 'donor' ? 'donate.html' : 'homes.html';
              return;
            }

            if (!firebaseUser.emailVerified && !isPublicPage) {
              App.UI.showToast('Please verify your email address. Check your inbox.', 'error');
            }

            // Setup dashboards
            if (userData) {
              const badge = document.getElementById('userBadgeName');
              if (badge) badge.innerText = userData.name;
              
              if (window.App.Chat) App.Chat.initNotifications();
            }

            if (userData.role === 'donor' && document.getElementById('myDonationsList')) {
              if (window.App.Donations) App.Donations.renderDonorListings();
            }
            if (userData.role === 'home' && document.getElementById('availableFoodList')) {
              if (window.App.Donations) App.Donations.renderHomeListings();
            }

          } else {
             if (!isPublicPage) {
               firebase.auth().signOut();
               window.location.href = 'index.html';
             }
          }
        } catch (err) {
          console.error("Error fetching user data:", err);
          if (!isPublicPage) window.location.href = 'index.html';
        }
      } else {
        App.currentUser = null;
        if (!isPublicPage) {
          window.location.href = 'index.html';
        }
      }
    });
  },

  register: async (e) => {
    e.preventDefault();
    App.isAuthenticating = true;
    const btn = e.target.querySelector('button[type="submit"]');
    const orig = btn.textContent;
    btn.innerHTML = '<span class="spinner"></span> Creating...';
    btn.disabled = true;

    const role = document.querySelector('input[name="role"]:checked').value;
    const name = document.getElementById('regName').value.trim();
    const org = document.getElementById('regOrg')?.value.trim() || '';
    const email = document.getElementById('regEmail').value.trim();
    const password = document.getElementById('regPassword').value;
    const confirmPassword = document.getElementById('regConfirmPassword').value;

    if (password !== confirmPassword) {
      App.UI.showToast('Passwords do not match.', 'error');
      btn.textContent = orig;
      btn.disabled = false;
      App.isAuthenticating = false;
      return;
    }

    try {
      const userCredential = await firebase.auth().createUserWithEmailAndPassword(email, password);
      const user = userCredential.user;

      const userDoc = {
        uid: user.uid,
        email: email,
        name: name,
        role: role,
        org: role === 'donor' ? org : '',
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      };

      await db.collection('users').doc(user.uid).set(userDoc);
      App.currentUser = { ...userDoc, id: user.uid };
      
      try {
        await user.sendEmailVerification();
      } catch (err) {
        console.error("Failed to send verification email:", err);
      }

      btn.textContent = 'Success!';
      App.UI.showToast('Account created successfully!', 'success');
      
      setTimeout(() => {
        window.location.href = role === 'donor' ? 'donate.html' : 'homes.html';
      }, 1000);

    } catch (error) {
      console.error(error);
      App.UI.showToast('Registration Failed: ' + error.message, 'error');
      btn.textContent = orig;
      btn.disabled = false;
      App.isAuthenticating = false;
    }
  },

  login: async (e) => {
    e.preventDefault();
    App.isAuthenticating = true;
    const btn = document.getElementById('loginBtn');
    const orig = btn.textContent;
    btn.innerHTML = '<span class="spinner"></span> Logging In...';
    btn.disabled = true;

    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;

    try {
      const userCredential = await firebase.auth().signInWithEmailAndPassword(email, password);
      const user = userCredential.user;

      const doc = await db.collection('users').doc(user.uid).get();
      if (!doc.exists) {
        throw new Error('User profile not found in database.');
      }
      
      const userData = doc.data();
      App.currentUser = { ...userData, id: user.uid };
      
      btn.textContent = 'Success!';
      App.UI.showToast('Logged in successfully!', 'success');
      setTimeout(() => {
        window.location.href = userData.role === 'donor' ? 'donate.html' : 'homes.html';
      }, 500);

    } catch (error) {
      console.error(error);
      let errorMsg = 'Login failed. Please try again.';
      if (error.code === 'auth/user-not-found' || error.code === 'auth/invalid-credential' || error.code === 'auth/wrong-password') {
         errorMsg = 'Incorrect email or password.';
      } else if (error.code === 'auth/too-many-requests') {
         errorMsg = 'Too many failed login attempts. Please try again later.';
      } else {
         errorMsg = error.message;
      }
      App.UI.showToast(errorMsg, 'error');
      btn.textContent = orig;
      btn.disabled = false;
      App.isAuthenticating = false;
    }
  },

  resetPassword: async () => {
    const email = prompt("Enter your email address to reset password:");
    if (!email) return;
    try {
      await firebase.auth().sendPasswordResetEmail(email.trim());
      App.UI.showToast('Password reset email sent. Please check your inbox.', 'success');
    } catch (err) {
      App.UI.showToast('Failed to send reset email: ' + err.message, 'error');
    }
  }
};
