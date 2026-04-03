// AI Brain Chat Widget - Embed Script
// Usage: Paste this script tag into your HTML:
// <script src="YOUR_SERVER_URL/embed.js" data-bot-title="My Bot" data-color="#10b981"></script>

(function() {
  var script = document.currentScript;
  var title = script.getAttribute('data-bot-title') || 'AI Brain';
  var color = script.getAttribute('data-color') || '#10b981';
  var serverUrl = script.getAttribute('data-server') || window.location.origin;
  
  // Create container
  var container = document.createElement('div');
  container.id = 'ai-brain-widget-root';
  document.body.appendChild(container);
  
  // Create floating button
  var button = document.createElement('button');
  button.id = 'ai-brain-fab';
  button.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2"><path d="M12 2a8 8 0 0 1 8 8v2l2 2H4l2-2v-2a8 8 0 0 1 8-8z"/><path d="M9 18h6"/><path d="M10 22h4"/></svg>';
  button.style.cssText = 'position:fixed;bottom:24px;right:24px;width:56px;height:56px;border-radius:50%;background:' + color + ';border:none;cursor:pointer;z-index:99999;box-shadow:0 4px 12px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;transition:transform 0.2s;';
  
  // Create chat window
  var chatWindow = document.createElement('div');
  chatWindow.id = 'ai-brain-chat-window';
  chatWindow.style.cssText = 'position:fixed;bottom:96px;right:24px;width:380px;max-width:calc(100vw - 32px);height:520px;max-height:calc(100vh - 120px);background:white;border-radius:16px;box-shadow:0 8px 32px rgba(0,0,0,0.15);z-index:99998;display:none;flex-direction:column;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;';
  
  chatWindow.innerHTML = '<div style="background:' + color + ';color:white;padding:16px 20px;display:flex;align-items:center;justify-content:space-between;"><div style="display:flex;align-items:center;gap:10px;"><div style="width:32px;height:32px;border-radius:8px;background:rgba(255,255,255,0.2);display:flex;align-items:center;justify-content:center;font-size:16px;">\ud83e\udde0</div><div><div style="font-weight:600;font-size:14px;">' + title + '</div><div style="font-size:11px;opacity:0.8;">Online</div></div></div><button id="ai-brain-close" style="background:none;border:none;color:white;cursor:pointer;font-size:20px;line-height:1;">\u2715</button></div><div id="ai-brain-messages" style="flex:1;overflow-y:auto;padding:16px;display:flex;flex-direction:column;gap:12px;"><div style="background:#f0fdf4;border-radius:12px;padding:10px 14px;max-width:85%;font-size:13px;line-height:1.5;color:#374151;">\ud83d\udc4b Hi! I\'m ' + title + '. How can I help you today?</div></div><div style="padding:12px;border-top:1px solid #e5e7eb;display:flex;gap:8px;"><input id="ai-brain-input" type="text" placeholder="Type a message..." style="flex:1;border:1px solid #d1d5db;border-radius:20px;padding:8px 16px;font-size:13px;outline:none;" /><button id="ai-brain-send" style="background:' + color + ';color:white;border:none;border-radius:20px;padding:8px 16px;cursor:pointer;font-size:13px;">Send</button></div>';
  
  container.appendChild(button);
  container.appendChild(chatWindow);
  
  // Toggle chat
  var isOpen = false;
  button.onclick = function() {
    isOpen = !isOpen;
    chatWindow.style.display = isOpen ? 'flex' : 'none';
    if (isOpen) {
      var input = document.getElementById('ai-brain-input');
      if (input) input.focus();
    }
  };
  document.getElementById('ai-brain-close').onclick = function() {
    isOpen = false;
    chatWindow.style.display = 'none';
  };
  
  // Send message
  var conversationId = null;
  function sendMessage() {
    var input = document.getElementById('ai-brain-input');
    var msg = input.value.trim();
    if (!msg) return;
    
    var messagesDiv = document.getElementById('ai-brain-messages');
    
    // User message
    var userBubble = document.createElement('div');
    userBubble.style.cssText = 'background:' + color + ';color:white;border-radius:12px;padding:10px 14px;max-width:85%;align-self:flex-end;font-size:13px;line-height:1.5;';
    userBubble.textContent = msg;
    messagesDiv.appendChild(userBubble);
    
    // Typing indicator
    var typing = document.createElement('div');
    typing.id = 'ai-brain-typing';
    typing.style.cssText = 'background:#f3f4f6;border-radius:12px;padding:10px 14px;max-width:85%;font-size:13px;color:#6b7280;';
    typing.textContent = 'Thinking...';
    messagesDiv.appendChild(typing);
    messagesDiv.scrollTop = messagesDiv.scrollHeight;
    
    input.value = '';
    
    fetch(serverUrl + '/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: msg, conversationId: conversationId })
    })
    .then(function(r) { return r.json(); })
    .then(function(data) {
      conversationId = data.conversationId;
      var typingEl = document.getElementById('ai-brain-typing');
      if (typingEl) typingEl.remove();
      
      var aiBubble = document.createElement('div');
      aiBubble.style.cssText = 'background:#f0fdf4;border-radius:12px;padding:10px 14px;max-width:85%;font-size:13px;line-height:1.5;color:#374151;white-space:pre-wrap;';
      aiBubble.textContent = data.response;
      messagesDiv.appendChild(aiBubble);
      messagesDiv.scrollTop = messagesDiv.scrollHeight;
    })
    .catch(function() {
      var typingEl = document.getElementById('ai-brain-typing');
      if (typingEl) typingEl.remove();
      var errBubble = document.createElement('div');
      errBubble.style.cssText = 'background:#fef2f2;border-radius:12px;padding:10px 14px;max-width:85%;font-size:13px;color:#991b1b;';
      errBubble.textContent = 'Sorry, something went wrong. Please try again.';
      messagesDiv.appendChild(errBubble);
    });
  }
  
  document.getElementById('ai-brain-send').onclick = sendMessage;
  document.getElementById('ai-brain-input').onkeypress = function(e) {
    if (e.key === 'Enter') sendMessage();
  };
})();
