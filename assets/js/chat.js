// assets/js/chat.js
window.App = window.App || {};

App.Chat = {
  currentUnsubscribe: null,

  openChat: (donationId, otherPartyName, otherPartyId) => {
    const user = App.Auth.getUser();
    if (!user) return App.UI.showToast('You must be logged in to chat.', 'error');

    // Create UI
    const overlay = document.createElement('div');
    overlay.className = 'chat-overlay';
    
    const modal = document.createElement('div');
    modal.className = 'chat-modal';

    modal.innerHTML = `
      <div class="chat-header">
        <h3>Chat with ${App.UI._esc(otherPartyName)}</h3>
        <button class="chat-close">&times;</button>
      </div>
      <div class="chat-messages" id="chatMessages">
        <div style="text-align:center; color: var(--text-muted); font-size: 0.85rem; margin-top: 1rem;">Loading messages...</div>
      </div>
      <form class="chat-input-area" id="chatForm">
        <input type="text" id="chatInput" placeholder="Type a message..." required autocomplete="off">
        <button type="submit">Send</button>
      </form>
    `;

    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    const messagesContainer = document.getElementById('chatMessages');
    const chatForm = document.getElementById('chatForm');
    const chatInput = document.getElementById('chatInput');

    const closeChat = () => {
      if (App.Chat.currentUnsubscribe) {
        App.Chat.currentUnsubscribe();
        App.Chat.currentUnsubscribe = null;
      }
      document.body.removeChild(overlay);
    };

    overlay.querySelector('.chat-close').onclick = closeChat;
    overlay.onclick = (e) => {
      if (e.target === overlay) closeChat();
    };

    // Load Messages
    App.Chat.currentUnsubscribe = db.collection('messages')
      .where('donationId', '==', donationId)
      .onSnapshot((snapshot) => {
        messagesContainer.innerHTML = '';
        if (snapshot.empty) {
          messagesContainer.innerHTML = `<div style="text-align:center; color: var(--text-muted); font-size: 0.85rem; margin-top: 1rem;">No messages yet. Say hi!</div>`;
          return;
        }

        const docs = snapshot.docs.sort((a, b) => {
          const tA = a.data().createdAt?.toMillis() || 0;
          const tB = b.data().createdAt?.toMillis() || 0;
          return tA - tB;
        });

        docs.forEach((doc) => {
          const data = doc.data();
          const isSent = data.senderId === user.id;
          const time = data.createdAt ? new Date(data.createdAt.toMillis()).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : 'Just now';
          
          messagesContainer.insertAdjacentHTML('beforeend', `
            <div class="chat-message ${isSent ? 'sent' : 'received'}">
              ${App.UI._esc(data.text)}
              <span class="chat-message-time">${time}</span>
            </div>
          `);
        });
        
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
      }, (error) => {
        console.error("Error loading messages:", error);
        messagesContainer.innerHTML = `<div style="text-align:center; color: red; font-size: 0.85rem; margin-top: 1rem;">Failed to load messages.</div>`;
      });

    // Send Message
    chatForm.onsubmit = async (e) => {
      e.preventDefault();
      const text = chatInput.value.trim();
      if (!text) return;

      const btn = chatForm.querySelector('button');
      btn.disabled = true;

      try {
        await db.collection('messages').add({
          donationId,
          text,
          senderId: user.id,
          senderName: user.name,
          recipientId: otherPartyId,
          createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        chatInput.value = '';
      } catch (err) {
        console.error("Error sending message:", err);
        App.UI.showToast("Failed to send message", "error");
      } finally {
        btn.disabled = false;
        chatInput.focus();
      }
    };
    
    // Focus input on open
    setTimeout(() => chatInput.focus(), 100);
  },

  openGlobalMessages: async () => {
    const user = App.Auth.getUser();
    if (!user) return;
    
    const badge = document.getElementById('msgBadge');
    if (badge) badge.style.display = 'none';
    
    const overlay = document.createElement('div');
    overlay.className = 'chat-overlay';
    const modal = document.createElement('div');
    modal.className = 'chat-modal';
    modal.innerHTML = `
      <div class="chat-header">
        <h3>Your Active Chats</h3>
        <button class="chat-close">&times;</button>
      </div>
      <div class="chat-messages" id="globalChatList" style="padding: 1rem; overflow-y: auto;">
        <div style="text-align:center; color: var(--text-muted); font-size: 0.85rem; margin-top: 1rem;">Loading...</div>
      </div>
    `;
    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    overlay.querySelector('.chat-close').onclick = () => document.body.removeChild(overlay);
    overlay.onclick = (e) => { if (e.target === overlay) document.body.removeChild(overlay); };

    const listContainer = document.getElementById('globalChatList');
    try {
      const isDonor = user.role === 'donor';
      const snap = await db.collection('donations')
        .where(isDonor ? 'donorId' : 'claimedBy.id', '==', user.id)
        .get();

      const validChats = snap.docs.filter(doc => ['claimed', 'completed'].includes(doc.data().status));

      if (validChats.length === 0) {
        listContainer.innerHTML = `<div style="text-align:center; color: var(--text-muted); font-size: 0.85rem; margin-top: 1rem;">No active chats found.</div>`;
        return;
      }

      listContainer.innerHTML = '';
      validChats.forEach(doc => {
        const d = doc.data();
        const otherName = isDonor ? d.claimedBy?.name : d.donorName;
        const otherId = isDonor ? d.claimedBy?.id : d.donorId;
        const div = document.createElement('div');
        div.style.padding = '0.75rem';
        div.style.borderBottom = '1px solid var(--border-color)';
        div.style.cursor = 'pointer';
        div.style.display = 'flex';
        div.style.justifyContent = 'space-between';
        div.style.alignItems = 'center';
        div.innerHTML = `
          <div>
            <strong>${App.UI._esc(otherName)}</strong><br>
            <span style="font-size: 0.8rem; color: var(--text-muted);">${App.UI._esc(d.foodType)}</span>
          </div>
          <button class="btn btn-secondary btn-sm">Chat</button>
        `;
        div.onclick = () => {
          document.body.removeChild(overlay);
          App.Chat.openChat(doc.id, otherName, otherId);
        };
        listContainer.appendChild(div);
      });
    } catch(err) {
      listContainer.innerHTML = `<div style="text-align:center; color: red; font-size: 0.85rem; margin-top: 1rem;">Failed to load chats.</div>`;
    }
  },

  initNotifications: () => {
    const user = App.Auth.getUser();
    if (!user) return;

    if (Notification.permission !== "granted" && Notification.permission !== "denied") {
      Notification.requestPermission();
    }

    db.collection('messages')
      .where('recipientId', '==', user.id)
      .onSnapshot((snapshot) => {
        snapshot.docChanges().forEach((change) => {
          if (change.type === 'added') {
            const data = change.doc.data();
            const now = new Date().getTime();
            const msgTime = data.createdAt ? data.createdAt.toMillis() : now;
            
            // Only notify for messages newer than 10 seconds (avoid spam on reload)
            if (now - msgTime < 10000) { 
              const badge = document.getElementById('msgBadge');
              if (badge) badge.style.display = 'inline-block';
              
              App.UI.showToast(`New message from ${data.senderName}`, 'success');

              if (Notification.permission === "granted") {
                new Notification(`New message from ${data.senderName}`, {
                  body: data.text,
                  icon: 'assets/img/favicon.svg'
                });
              }
            }
          }
        });
      });
  }
};
