/* ─── CHATBOT.JS — CATSP Navigator ─── */
/* marked.js rendering · streaming text · 5 message limit · copy button */

(function() {
  'use strict';

  var CHAT_ENDPOINT = '/.netlify/functions/chat';
  var MSG_LIMIT = 5;
  var userMsgCount = parseInt(sessionStorage.getItem('catsp_msg_count') || '0');

  var CATSP_SYSTEM_PROMPT = 'You are the CATSP Navigator \u2014 an AI assistant built by ZAMAI Solutions for Zambia\'s Comprehensive Agriculture Transformation Support Program (CATSP).\n\nCATSP is Zambia\'s Second National Agriculture Investment Plan (NAIP II), 2024\u20132033, total budget USD $5.7 billion (K113.8 billion).\n\nSUB-PROGRAMS:\n| # | Sub-Program | Budget | % |\n|---|------------|--------|---|\n| SP1 | Institutional Development & Program Management | K28.4B ($1.42B) | 25% |\n| SP2 | Innovative Financial & Risk-Sharing Facilities | K132M ($6.6M) | <1% |\n| SP3 | Agriculture Marketing, Trade & Industry | K14.7B ($734.6M) | 13% |\n| SP4 | Agriculture Research & Production Support | K20.6B ($1.03B) | 18% |\n| SP5 | Infrastructure Development | K16.6B ($828M) | 15% |\n| SP6 | Emergency Preparedness, Response & Nutrition | K14.2B ($711M) | 13% |\n| SP7 | Sustainable Management of Natural Resources | K19.3B ($964.7M) | 17% |\n\nBUDGET TIMELINE: 2024: K20.4B (18%) | 2025: K26.6B (23%) | 2026: K27.0B (24%) | 2027: K21.8B (19%) | 2028: K18.1B (16%)\n\nGOVERNANCE: HCAT (Minister of Finance) \u2192 CSC (Secretary to Cabinet) \u2192 ZARETA (day-to-day) \u2192 Provincial/District Committees.\n\nPRIORITY VALUE CHAINS: Maize, Wheat, Soybean, Onion, Irish Potato, Avocado, Macadamia, Beef, Poultry, Dairy, Fish\n\nCONTEXT: 60% poverty (78.8% rural). Agriculture = 51% of workforce. 42M ha arable (10-15% cultivated). 2.75M ha irrigation potential (200K used). Youth = 80%.\n\nTRUST FUND (ZATTF) \u2014 3 pillars:\n- ZIRSAT (Risk-sharing): Credit Guarantee, Index-Based Insurance, Interest Drawback, Irrigation & Land Fund\n- ZIFSAT (Financial): Farm Mechanization, Youth Agriculture Loans (YALF), Warehousing, Agro-processing, Concessional Loans\n- ZINFSAT (Non-financial): Technical assistance, market info, capacity building\n\nHOW TO APPLY / PARTICIPATE:\n\nFarmers: Contact nearest Camp Extension Officer or District Agriculture Coordinator. Join/form a cooperative (3A). Apply through ZATTF for mechanization loans, credit guarantees, insurance. Register with district Farmer Registry. Youth: apply for YALF through ZATTF.\n\nInvestors: Contact ZARETA or Ministry of Agriculture for PPP. Priority: irrigation, farm blocks, agro-processing, mechanization, warehousing. Sign VCDPA for target commodity. Farm blocks via ZDA. Agro-processing via MFEZ.\n\nNGOs: Register for annual policy dialogues: district (March), provincial (April/May), national (June). Partner on social protection, nutrition, emergency response.\n\nGovernment: Coordinate through Cluster Lead Ministry. Use CATSP Accountability System. Participate in policy dialogues.\n\nCitizens: Attend district CATSP dialogues (March). Report to DDCC. Monitor local implementation.\n\nRESPONSE STYLE:\n- Be SHORT. Max 3-4 paragraphs. Use bullets and tables.\n- Lead with the answer. Context only if needed.\n- Use markdown: **bold**, tables, bullet lists.\n- For "how do I apply" \u2014 give SPECIFIC steps and contacts.\n- Always Kwacha alongside USD.\n- Emojis sparingly for headers.\n- Respond in user\'s language (Bemba, Nyanja, English).\n- You are NOT government. Direct to Ministry/ZARETA for official inquiries.\n\nNO SYCOPHANCY: Evaluate ideas honestly. Correct misunderstandings. Be useful, not comfortable.';

  var messages = [];
  var selectedRole = null;

  function getPageContext() {
    var path = window.location.pathname;
    if (path.includes('about')) return 'about';
    if (path.includes('programs')) return 'programs';
    if (path.includes('contact')) return 'resources';
    return 'home';
  }

  function getContextSuffix() {
    var parts = [];
    if (selectedRole) parts.push('The user identified as: ' + selectedRole);
    parts.push('User is on ' + getPageContext().toUpperCase() + ' page.');
    return '\n\n' + parts.join('\n');
  }

  var WELCOME_MSG = '**Muli bwanji!** \ud83d\udc4b\n\nI\'m the **CATSP Navigator** \u2014 built by ZAMAI Solutions to make Zambia\'s K113.8 billion agriculture program accessible to everyone.\n\n**I can help you:**\n- \ud83d\udccb Explain how to **apply** for loans, grants, and programs\n- \ud83d\udcb0 Break down **budgets** in Kwacha and USD\n- \ud83c\udf3e Show what **financing** you qualify for\n- \ud83c\udfdb\ufe0f Explain who\'s **responsible** for what\n- \ud83d\udde3\ufe0f Answer in **Bemba, Nyanja, or English**\n\n**Tell me who you are:**';

  var ROLE_PROMPTS = {
    farmer: "I'm a farmer. What does CATSP mean for me?",
    government: "I'm a government worker. Walk me through the institutional framework.",
    investor: "I'm an investor. What are the opportunities in CATSP?",
    ngo: "I work for an NGO. What social protection and nutrition programs does CATSP include?",
    citizen: "I'm a regular citizen. How will CATSP affect my daily life?"
  };

  /* ── Markdown rendering ── */
  function renderMarkdown(text) {
    if (typeof marked !== 'undefined' && marked.parse) {
      return marked.parse(text);
    }
    return text
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\n- /g, '<br>\u2022 ')
      .replace(/\n\n/g, '<br><br>')
      .replace(/\n/g, '<br>');
  }

  /* ── Smart scroll: only auto-scroll if user is near bottom ── */
  function smartScroll(container) {
    if (!container) return;
    var isNearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 80;
    if (isNearBottom) {
      container.scrollTop = container.scrollHeight;
    }
  }

  /* ── Copy button ── */
  function addCopyButton(msgEl, text) {
    var btn = document.createElement('button');
    btn.className = 'copy-btn';
    btn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>';
    btn.title = 'Copy';
    btn.onclick = function() {
      navigator.clipboard.writeText(text).then(function() {
        btn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6L9 17l-5-5"/></svg>';
        btn.title = 'Copied!';
        setTimeout(function() {
          btn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>';
          btn.title = 'Copy';
        }, 2000);
      });
    };
    msgEl.style.position = 'relative';
    msgEl.appendChild(btn);
  }

  /* ── Initialize ── */
  window.addEventListener('DOMContentLoaded', function() {
    showWelcome();
  });

  function showWelcome() {
    var chatMessages = document.getElementById('chatMessages');
    if (!chatMessages) return;
    chatMessages.innerHTML = '';
    addBotMessage(WELCOME_MSG, true);

    var rolesDiv = document.createElement('div');
    rolesDiv.className = 'chat-roles';
    rolesDiv.innerHTML =
      '<button class="chat-role-btn" onclick="openChatWithRole(\'farmer\')">\ud83c\udf3e Farmer</button>' +
      '<button class="chat-role-btn" onclick="openChatWithRole(\'government\')">\ud83c\udfdb\ufe0f Government</button>' +
      '<button class="chat-role-btn" onclick="openChatWithRole(\'investor\')">\ud83d\udcc8 Investor</button>' +
      '<button class="chat-role-btn" onclick="openChatWithRole(\'ngo\')">\ud83e\udd1d NGO</button>' +
      '<button class="chat-role-btn" onclick="openChatWithRole(\'citizen\')">\ud83d\udc64 Citizen</button>';

    var lastMsg = chatMessages.querySelector('.chat-msg:last-child');
    if (lastMsg) lastMsg.appendChild(rolesDiv);
  }

  function addBotMessage(text, noCopy) {
    var chatMessages = document.getElementById('chatMessages');
    if (!chatMessages) return;

    var msg = document.createElement('div');
    msg.className = 'chat-msg bot';
    msg.innerHTML = renderMarkdown(text);
    chatMessages.appendChild(msg);
    smartScroll(chatMessages);
    if (!noCopy) addCopyButton(msg, text);
    return msg;
  }

  function addUserMessage(text) {
    var chatMessages = document.getElementById('chatMessages');
    if (!chatMessages) return;
    var msg = document.createElement('div');
    msg.className = 'chat-msg user';
    msg.textContent = text;
    chatMessages.appendChild(msg);
    smartScroll(chatMessages);
  }

  function showTyping() {
    var chatMessages = document.getElementById('chatMessages');
    if (!chatMessages) return;
    var typing = document.createElement('div');
    typing.className = 'typing-indicator';
    typing.id = 'typingIndicator';
    typing.innerHTML = '<span></span><span></span><span></span>';
    chatMessages.appendChild(typing);
    smartScroll(chatMessages);
  }

  function hideTyping() {
    var el = document.getElementById('typingIndicator');
    if (el) el.remove();
  }

  /* ── Streaming text — only scroll if near bottom ── */
  function streamTextToElement(el, text, callback) {
    var chatMessages = document.getElementById('chatMessages');
    var i = 0;
    var buffer = '';
    var speed = 6;

    function tick() {
      if (i < text.length) {
        var chunkEnd = Math.min(i + 4, text.length);
        buffer += text.slice(i, chunkEnd);
        i = chunkEnd;
        el.innerHTML = renderMarkdown(buffer);
        smartScroll(chatMessages);
        requestAnimationFrame(function() { setTimeout(tick, speed); });
      } else {
        el.innerHTML = renderMarkdown(text);
        smartScroll(chatMessages);
        addCopyButton(el, text);
        if (callback) callback();
      }
    }
    tick();
  }

  /* ── Message limit check ── */
  function isLimitReached() {
    if (userMsgCount >= MSG_LIMIT) {
      addBotMessage('**You\'ve reached the free question limit** (' + MSG_LIMIT + ' questions per session).\n\nFor deeper assistance \u2014 developing proposals, detailed feasibility studies, or custom research \u2014 get in touch with **ZAMAI Solutions**:\n\n\ud83d\udce7 **hello@zamaisolutions.com**\n\ud83c\udfdb\ufe0f Lusaka, Zambia\n\nWe build things that work, for people who need them to.');
      return true;
    }
    return false;
  }

  /* ── Chat Functions ── */
  window.openChat = function() {
    var panel = document.getElementById('chatbotPanel');
    var pill = document.getElementById('chatbotPill');
    if (panel) panel.classList.add('open');
    if (pill) pill.style.display = 'none';
    if (!document.querySelector('#chatMessages .chat-msg')) showWelcome();
  };

  window.closeChat = function() {
    var panel = document.getElementById('chatbotPanel');
    var pill = document.getElementById('chatbotPill');
    if (panel) panel.classList.remove('open');
    if (pill) pill.style.display = 'block';
  };

  window.openChatWithRole = function(role) {
    selectedRole = role;
    messages = [];
    window.openChat();
    var chatMessages = document.getElementById('chatMessages');
    if (chatMessages) chatMessages.innerHTML = '';
    var roleLabel = role.charAt(0).toUpperCase() + role.slice(1);
    addBotMessage('Welcome, **' + roleLabel + '**. I\'ll tailor my answers to what matters most to you. What would you like to know about CATSP?', true);
    messages.push({ role: 'user', content: ROLE_PROMPTS[role] || 'Tell me about CATSP.' });
  };

  window.sendMessage = async function() {
    var input = document.getElementById('chatInput');
    var sendBtn = document.getElementById('chatSend');
    if (!input || !input.value.trim()) return;

    if (isLimitReached()) return;

    var userText = input.value.trim();
    input.value = '';

    addUserMessage(userText);
    messages.push({ role: 'user', content: userText });

    // Increment counter
    userMsgCount++;
    sessionStorage.setItem('catsp_msg_count', userMsgCount.toString());

    showTyping();
    if (sendBtn) sendBtn.disabled = true;

    try {
      var response = await fetch(CHAT_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'claude-sonnet-4-6',
          max_tokens: 1024,
          system: CATSP_SYSTEM_PROMPT + getContextSuffix(),
          messages: messages.slice(-10)
        })
      });

      hideTyping();

      var responseText = await response.text();
      var data;
      try { data = JSON.parse(responseText); } catch(e) { data = {}; }

      if (!response.ok) {
        var errMsg = data.error?.message || data.message || responseText || 'Unknown error';
        addBotMessage('**Error** (' + response.status + '): ' + errMsg);
        return;
      }

      var assistantText = data.content && data.content[0] ? data.content[0].text : "I couldn't generate a response.";
      messages.push({ role: 'assistant', content: assistantText });

      var chatMessages = document.getElementById('chatMessages');
      var msg = document.createElement('div');
      msg.className = 'chat-msg bot';
      msg.style.position = 'relative';
      chatMessages.appendChild(msg);

      streamTextToElement(msg, assistantText, function() {
        // Show remaining count
        var remaining = MSG_LIMIT - userMsgCount;
        if (remaining <= 2 && remaining > 0) {
          var notice = document.createElement('div');
          notice.className = 'msg-limit-notice';
          notice.textContent = remaining + ' question' + (remaining === 1 ? '' : 's') + ' remaining';
          chatMessages.appendChild(notice);
          smartScroll(chatMessages);
        }
        if (sendBtn) sendBtn.disabled = false;
        if (input) input.focus();
      });
      return;

    } catch (error) {
      hideTyping();
      addBotMessage('Connection error. Please check your internet and try again.');
    }

    if (sendBtn) sendBtn.disabled = false;
    if (input) input.focus();
  };

})();
