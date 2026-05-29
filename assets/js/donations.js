// assets/js/donations.js
window.App = window.App || {};

App.Donations = {
  createDonation: async (e) => {
    e.preventDefault();
    const user = App.Auth.getUser();
    const btn  = e.target.querySelector('button[type="submit"]');
    const orig = btn.textContent;

    const foodType = document.getElementById('foodType').value.trim();
    const quantity = document.getElementById('quantity').value.trim();
    const prepTime = document.getElementById('prepTime').value;
    const expiryTime = document.getElementById('expiryTime').value;
    const location = document.getElementById('location').value.trim();
    const contact = document.getElementById('contact').value.trim();
    const category = document.getElementById('category').value;
    const lat = parseFloat(document.getElementById('lat')?.value) || null;
    const lng = parseFloat(document.getElementById('lng')?.value) || null;

    const phoneRegex = /^\+?[\d\s\-()]{7,15}$/;
    if (!phoneRegex.test(contact)) {
      return App.UI.showToast('Please enter a valid phone number.', 'error');
    }
    
    const pDate = new Date(prepTime);
    const eDate = new Date(expiryTime);
    const now = new Date();

    if (eDate <= pDate) {
      return App.UI.showToast('Expiry time must be after preparation time.', 'error');
    }
    if (eDate <= now) {
      return App.UI.showToast('Expiry time must be in the future.', 'error');
    }

    btn.innerHTML = '<span class="spinner"></span> Posting...';
    btn.disabled = true;

    try {
      await db.collection('donations').add({
        donorId:   user.id,
        donorName: App.UI._sanitize(user.name),
        donorOrg:  App.UI._sanitize(user.org),
        foodType:  App.UI._sanitize(foodType),
        quantity:  App.UI._sanitize(quantity),
        category:  category,
        prepTime:  prepTime,
        expiryTime:expiryTime,
        location:  App.UI._sanitize(location),
        lat:       lat,
        lng:       lng,
        contact:   App.UI._sanitize(contact),
        status:    'available',
        claimedBy: null,
        claimedAt: null,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });

      e.target.reset();
      document.getElementById('locationStatus').textContent = "Location: Not Set";
      document.getElementById('locationStatus').style.color = "var(--text-muted)";
      document.getElementById('lat').value = '';
      document.getElementById('lng').value = '';

      btn.textContent = '✓ Posted!';
      App.UI.showToast('Donation posted successfully!', 'success');
      setTimeout(() => { btn.textContent = orig; btn.disabled = false; }, 2500);
      App.Donations.renderDonorListings();

    } catch (err) {
      console.error(err);
      App.UI.showToast('Failed to post donation. Please try again.', 'error');
      btn.textContent = orig;
      btn.disabled = false;
    }
  },

  deleteDonation: async (id) => {
    if (!confirm('Remove this donation? This cannot be undone.')) return;
    try {
      await db.collection('donations').doc(id).delete();
      App.UI.showToast('Donation removed.', 'success');
      App.Donations.renderDonorListings();
    } catch (err) {
      console.error(err);
      App.UI.showToast('Could not remove. Please try again.', 'error');
    }
  },

  markAsCompleted: async (id) => {
    if (!confirm('Mark this donation as successfully collected?')) return;
    try {
      await db.collection('donations').doc(id).update({
        status: 'completed',
        completedAt: firebase.firestore.FieldValue.serverTimestamp()
      });
      App.UI.showToast('Donation marked as completed.', 'success');
      App.Donations.renderDonorListings();
    } catch (err) {
      console.error(err);
      App.UI.showToast('Could not update status. Please try again.', 'error');
    }
  },

  renderDonorListings: async () => {
    const listEl = document.getElementById('myDonationsList');
    if (!listEl) return;

    const user = App.Auth.getUser();
    listEl.innerHTML = App.UI._skeleton();

    try {
      const snap = await db.collection('donations')
        .where('donorId', '==', user.id)
        .get();

      if (snap.empty) {
        listEl.innerHTML = `<div class="empty-state">
          <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" width="48" height="48" style="opacity: 0.5; margin: 0 auto 1rem;"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"></path></svg>
          <p>You haven't made any food donations yet.</p>
        </div>`;
        return;
      }

      listEl.innerHTML = '';
      let docs = snap.docs;
      docs.sort((a, b) => {
        const tA = a.data().createdAt?.toMillis() || 0;
        const tB = b.data().createdAt?.toMillis() || 0;
        return tB - tA;
      });

      docs.forEach(doc => {
        const d = doc.data();
        let statusClass = '';
        let statusText = d.status.toUpperCase();
        if (d.status === 'claimed') statusClass = 'claimed';
        if (d.status === 'completed') { statusClass = 'completed'; statusText = 'COMPLETED ✓'; }

        listEl.insertAdjacentHTML('beforeend', `
          <div class="card food-card">
            <div class="food-tag ${statusClass}">
              ${statusText}
            </div>
            <h3>${App.UI._esc(d.foodType)} <span style="font-size:0.8rem; color:var(--text-muted); font-weight:normal;">(${d.category || 'Any'})</span></h3>
            <div class="food-details">
              <p><span>Quantity:</span> ${App.UI._esc(d.quantity)}</p>
              <p><span>Prepared:</span> ${App.UI._fmt(d.prepTime)}</p>
              <p><span>Expires:</span> ${App.UI._fmt(d.expiryTime)}</p>
              <p><span>Location:</span> ${App.UI._esc(d.location)}</p>
              <p><span>Contact:</span> ${App.UI._esc(d.contact)}</p>
              ${d.status === 'claimed'
                ? `<p style="color:var(--accent-secondary);margin-top:1rem;">
                     <strong>Claimed by:</strong> ${App.UI._esc(d.claimedBy?.name || '—')}
                   </p>`
                : ''}
            </div>
            ${d.status === 'available'
              ? `<button class="btn btn-secondary btn-sm" style="margin-top:1rem; width:100%; margin-bottom: 0.5rem;" onclick="App.Donations.deleteDonation('${doc.id}')">🗑 Remove</button>`
              : ''}
            ${d.status === 'claimed'
              ? `<div style="display: flex; gap: 0.5rem; margin-top: 1rem;">
                   <button class="btn btn-secondary btn-sm" style="flex: 1;" onclick="App.Chat.openChat('${doc.id}', '${App.UI._esc(d.claimedBy?.name)}', '${d.claimedBy?.id}')">💬 Chat</button>
                   <button class="btn btn-primary btn-sm" style="flex: 1;" onclick="App.Donations.markAsCompleted('${doc.id}')">Mark Completed</button>
                 </div>`
              : ''}
            ${d.status === 'completed' && d.claimedBy
              ? `<button class="btn btn-secondary btn-sm" style="margin-top:1rem; width:100%;" onclick="App.Chat.openChat('${doc.id}', '${App.UI._esc(d.claimedBy?.name)}', '${d.claimedBy?.id}')">💬 Chat</button>`
              : ''}
          </div>
        `);
      });

    } catch (err) {
      console.error(err);
      listEl.innerHTML = `<div class="empty-state">Could not load donations. Check the console for details.</div>`;
    }
  },

  claimDonation: async (donationId) => {
    const user = App.Auth.getUser();
    if (!confirm('Accept this donation? The donor will see your home name and you are committing to pick it up.')) return;

    const btn = document.querySelector(`[data-claim="${donationId}"]`);
    if (btn) { btn.innerHTML = '<span class="spinner"></span> Claiming...'; btn.disabled = true; }

    try {
      await db.collection('donations').doc(donationId).update({
        status:    'claimed',
        claimedBy: { id: user.id, name: user.name },
        claimedAt: firebase.firestore.FieldValue.serverTimestamp()
      });
      App.UI.showToast('Donation claimed successfully! Please contact the donor.', 'success');
      App.Donations.renderHomeListings();
      if (window.App.Map) App.Map.fetchDonationsForMap();

    } catch (err) {
      console.error(err);
      App.UI.showToast('Could not claim. Please try again.', 'error');
      if (btn) { btn.textContent = 'Accept Food'; btn.disabled = false; }
    }
  },

  renderHomeListings: async () => {
    const listEl = document.getElementById('availableFoodList');
    if (!listEl) return;

    const user = App.Auth.getUser();
    listEl.innerHTML = App.UI._skeleton();

    try {
      const [availSnap, claimedSnap] = await Promise.all([
        db.collection('donations')
          .where('status', '==', 'available')
          .get(),
        db.collection('donations')
          .where('status', '==', 'claimed')
          .where('claimedBy.id', '==', user.id)
          .get()
      ]);

      let docs = [...availSnap.docs, ...claimedSnap.docs];
      
      docs.sort((a, b) => {
        const tA = a.data().createdAt?.toMillis() || 0;
        const tB = b.data().createdAt?.toMillis() || 0;
        return tB - tA;
      });

      // Filters
      const categoryFilter = document.getElementById('filterCategory')?.value;
      if (categoryFilter && categoryFilter !== 'all') {
        docs = docs.filter(doc => doc.data().category === categoryFilter);
      }

      if (docs.length === 0) {
        listEl.innerHTML = `<div class="empty-state">
          <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" width="48" height="48" style="opacity: 0.5; margin: 0 auto 1rem;"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
          <p>No food donations match your current criteria.</p>
        </div>`;
        return;
      }

      listEl.innerHTML = '';
      const now = new Date();

      docs.forEach(doc => {
        const d    = doc.data();
        const mine = d.status === 'claimed' && d.claimedBy?.id === user.id;
        
        let expiryAlert = '';
        const expiryDate = new Date(d.expiryTime);
        const hoursLeft = (expiryDate - now) / (1000 * 60 * 60);
        if (d.status === 'available' && hoursLeft > 0 && hoursLeft <= 2) {
          expiryAlert = `<span style="background: #ef4444; color: white; padding: 2px 6px; border-radius: 4px; font-size: 0.7rem; font-weight: bold; margin-left: 8px;">🔥 Expiring Soon</span>`;
        }

        listEl.insertAdjacentHTML('beforeend', `
          <div class="card food-card">
            <div class="food-tag ${mine ? 'claimed' : ''}">
              ${mine ? 'CLAIMED BY YOU' : 'AVAILABLE'}
            </div>
            <h3>${App.UI._esc(d.foodType)} <span style="font-size:0.8rem; color:var(--text-muted); font-weight:normal;">(${d.category || 'Any'})</span> ${expiryAlert}</h3>
            <div class="food-details">
              <p><span>Donor:</span> ${App.UI._esc(d.donorName)}${d.donorOrg ? ` (${App.UI._esc(d.donorOrg)})` : ''}</p>
              <p><span>Location:</span> ${App.UI._esc(d.location)}</p>
              <p><span>Quantity:</span> ${App.UI._esc(d.quantity)}</p>
              <p><span>Contact:</span> ${App.UI._esc(d.contact)}</p>
              <p><span>Expires:</span> ${App.UI._fmt(d.expiryTime)}</p>
            </div>
            ${d.status === 'available'
              ? `<button class="btn btn-primary w-full mt-4"
                         data-claim="${doc.id}"
                         onclick="App.Donations.claimDonation('${doc.id}')">
                   Accept Food
                 </button>`
              : `<div style="display: flex; gap: 0.5rem; margin-top: 1rem;">
                   <button class="btn btn-secondary w-full" disabled>Accepted ✓</button>
                   ${mine ? `<button class="btn btn-primary w-full" onclick="App.Chat.openChat('${doc.id}', '${App.UI._esc(d.donorName)}', '${d.donorId}')">💬 Chat</button>` : ''}
                 </div>`
            }
          </div>
        `);
      });

    } catch (err) {
      console.error(err);
      listEl.innerHTML = `<div class="empty-state">Could not load donations. Please refresh the page.</div>`;
    }
  }
};

document.addEventListener('DOMContentLoaded', () => {
  const donateForm = document.getElementById('donateForm');
  if (donateForm) {
    donateForm.addEventListener('submit', App.Donations.createDonation);
  }
});
