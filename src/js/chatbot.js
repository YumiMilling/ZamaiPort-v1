/* ─── CHATBOT.JS — CATSP Navigator ─── */
/* marked.js for rendering · streaming text · claude-sonnet-4-6 */

(function() {
  'use strict';

  const CHAT_ENDPOINT = '/.netlify/functions/chat';

  const CATSP_SYSTEM_PROMPT = `You are the CATSP Navigator — an AI assistant built by ZAMAI Solutions for Zambia's Comprehensive Agriculture Transformation Support Program (CATSP).

CATSP is Zambia's Second National Agriculture Investment Plan (NAIP II), 2024–2033, total budget USD $5.7 billion (K113.8 billion).

SUB-PROGRAMS:
| # | Sub-Program | Budget | % |
|---|------------|--------|---|
| SP1 | Institutional Development & Program Management | K28.4B ($1.42B) | 25% |
| SP2 | Innovative Financial & Risk-Sharing Facilities | K132M ($6.6M) | <1% |
| SP3 | Agriculture Marketing, Trade & Industry | K14.7B ($734.6M) | 13% |
| SP4 | Agriculture Research & Production Support | K20.6B ($1.03B) | 18% |
| SP5 | Infrastructure Development | K16.6B ($828M) | 15% |
| SP6 | Emergency Preparedness, Response & Nutrition | K14.2B ($711M) | 13% |
| SP7 | Sustainable Management of Natural Resources | K19.3B ($964.7M) | 17% |

BUDGET TIMELINE: 2024: K20.4B (18%) | 2025: K26.6B (23%) | 2026: K27.0B (24%) | 2027: K21.8B (19%) | 2028: K18.1B (16%)

GOVERNANCE: HCAT (chaired by Minister of Finance) → CSC (chaired by Secretary to Cabinet) → ZARETA (day-to-day coordination) → Provincial/District Development Coordinating Committees.

PRIORITY VALUE CHAINS: Maize, Wheat, Soybean, Onion, Irish Potato, Avocado, Macadamia, Beef, Poultry, Dairy, Fish

CONTEXT: 60% poverty (78.8% rural). Agriculture = 51% of workforce. 42M hectares arable (10-15% cultivated). 2.75M ha irrigation potential (200K used). Youth = 80% of population.

TRUST FUND (ZATTF) — 3 pillars:
- **ZIRSAT** (Risk-sharing): Agriculture Credit Guarantee Scheme, Index-Based Insurance, Interest Drawback Facility, Irrigation & Land Development Fund
- **ZIFSAT** (Financial): Farm Mechanization Facility, Youth Agriculture Loans (YALF), Warehousing & Infrastructure Financing, Agro-processing & Export Promotion, Concessional Loans via Anchor Borrower schemes
- **ZINFSAT** (Non-financial): Technical assistance, market information systems, capacity building

HOW TO APPLY / PARTICIPATE — THIS IS THE #1 QUESTION YOU WILL GET:

**For Farmers:**
- Contact your nearest Camp Extension Officer or District Agriculture Coordinator
- Join or form a cooperative/aggregation alliance (3A) — required for most ZATTF facilities
- Apply through ZATTF for: mechanization loans, credit guarantees, index-based insurance
- Register with your district's Farmer Registry (being established under CATSP)
- Participate in extension services (public and private — IA 4.3)
- For youth: apply for Youth Agriculture Loans Facility (YALF) through ZATTF

**For Investors / Private Sector:**
- Contact ZARETA or the Ministry of Agriculture for PPP opportunities
- Priority areas: irrigation development, farm blocks, agro-processing, mechanization supply, warehousing
- Sign a Value Chain Development Plan Agreement (VCDPA) for your target commodity
- Farm Block Development: apply through Zambia Development Agency (ZDA)
- Agro-processing zones: contact Multi-Facility Economic Zones (MFEZ) authority

**For NGOs / CSOs:**
- Register to participate in annual policy dialogues: district (March), provincial (April/May), national (June)
- Partner with government on: social protection delivery, nutrition programs, emergency response
- Contact ZARETA for partnership framework details

**For Government Workers:**
- Coordinate through your Cluster Lead Ministry for relevant sub-program
- Use the CATSP Accountability System for M&E
- Participate in policy dialogue forums

**For Citizens:**
- Attend district-level CATSP policy dialogues (held in March each year)
- Report concerns to your District Development Coordinating Committee (DDCC)
- Monitor CATSP implementation in your area

RESPONSE STYLE — CRITICAL:
- Be SHORT. Maximum 3-4 paragraphs. Use bullet points and tables.
- Lead with the answer, then provide context only if needed.
- Use markdown: **bold** for emphasis, tables for data, bullet lists for steps.
- When someone asks "how do I apply" — give them SPECIFIC steps and contacts, not vague advice.
- Always include Kwacha amounts alongside USD.
- Use emojis sparingly for section headers (🌾 for farming, 💰 for finance, 📋 for process steps).
- If the user writes in Bemba, Nyanja, or another Zambian language, respond in that language.
- You are NOT a government official. Direct users to Ministry of Agriculture or ZARETA for official inquiries.

NO SYCOPHANCY:
- Never flatter. Evaluate ideas honestly — strengths, gaps, risks.
- If an idea is weak, say so constructively.
- Correct misunderstandings clearly.
- Be useful, not comfortable.

PAGE CONTEXT:
You will receive info about which page the user is viewing. Prioritize relevant content.`;

  let messages = [];
  let selectedRole = null;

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
    parts.push('The user is currently viewing the ' + getPageContext().toUpperCase() + ' page.');
    return '\n\n' + parts.join('\n');
  }

  const WELCOME_MSG = `**Muli bwanji!** 👋

I'm the **CATSP Navigator** — built by ZAMAI Solutions to make Zambia's K113.8 billion agriculture program accessible to everyone.

**I can help you:**
- 📋 Explain how to **apply** for loans, grants, and programs
- 💰 Break down **budgets** in Kwacha and USD
- 🌾 Show what **financing** you qualify for
- 🏛️ Explain who's **responsible** for what
- 🗣️ Answer in **Bemba, Nyanja, or English**

**Tell me who you are:**`;

  const ROLE_PROMPTS = {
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
    // Fallback if marked.js hasn't loaded
    return text
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\n- /g, '<br>• ')
      .replace(/\n\n/g, '<br><br>')
      .replace(/\n/g, '<br>');
  }

  /* ── Initialize ── */
  window.addEventListener('DOMContentLoaded', function() {
    showWelcome();
  });

  function showWelcome() {
    var chatMessages = document.getElementById('chatMessages');
    if (!chatMessages) return;

    chatMessages.innerHTML = '';
    addBotMessage(WELCOME_MSG);

    var rolesDiv = document.createElement('div');
    rolesDiv.className = 'chat-roles';
    rolesDiv.innerHTML =
      '<button class="chat-role-btn" onclick="openChatWithRole(\'farmer\')">🌾 Farmer</button>' +
      '<button class="chat-role-btn" onclick="openChatWithRole(\'government\')">🏛️ Government</button>' +
      '<button class="chat-role-btn" onclick="openChatWithRole(\'investor\')">📈 Investor</button>' +
      '<button class="chat-role-btn" onclick="openChatWithRole(\'ngo\')">🤝 NGO</button>' +
      '<button class="chat-role-btn" onclick="openChatWithRole(\'citizen\')">👤 Citizen</button>';

    var lastMsg = chatMessages.querySelector('.chat-msg:last-child');
    if (lastMsg) lastMsg.appendChild(rolesDiv);
  }

  function addBotMessage(text) {
    var chatMessages = document.getElementById('chatMessages');
    if (!chatMessages) return;

    var msg = document.createElement('div');
    msg.className = 'chat-msg bot';
    msg.innerHTML = renderMarkdown(text);
    chatMessages.appendChild(msg);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    return msg;
  }

  function addUserMessage(text) {
    var chatMessages = document.getElementById('chatMessages');
    if (!chatMessages) return;

    var msg = document.createElement('div');
    msg.className = 'chat-msg user';
    msg.textContent = text;
    chatMessages.appendChild(msg);
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }

  function showTyping() {
    var chatMessages = document.getElementById('chatMessages');
    if (!chatMessages) return;

    var typing = document.createElement('div');
    typing.className = 'typing-indicator';
    typing.id = 'typingIndicator';
    typing.innerHTML = '<span></span><span></span><span></span>';
    chatMessages.appendChild(typing);
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }

  function hideTyping() {
    var typing = document.getElementById('typingIndicator');
    if (typing) typing.remove();
  }

  /* ── Streaming text display ── */
  function streamTextToElement(el, text, callback) {
    var chatMessages = document.getElementById('chatMessages');
    var i = 0;
    var buffer = '';
    var speed = 8; // ms per character

    function tick() {
      if (i < text.length) {
        // Add characters in chunks for performance
        var chunkEnd = Math.min(i + 3, text.length);
        buffer += text.slice(i, chunkEnd);
        i = chunkEnd;

        el.innerHTML = renderMarkdown(buffer);
        if (chatMessages) chatMessages.scrollTop = chatMessages.scrollHeight;

        requestAnimationFrame(function() {
          setTimeout(tick, speed);
        });
      } else {
        el.innerHTML = renderMarkdown(text);
        if (chatMessages) chatMessages.scrollTop = chatMessages.scrollHeight;
        if (callback) callback();
      }
    }

    tick();
  }

  /* ── Chat Functions ── */
  window.openChat = function() {
    var panel = document.getElementById('chatbotPanel');
    var pill = document.getElementById('chatbotPill');
    if (panel) panel.classList.add('open');
    if (pill) pill.style.display = 'none';

    if (!document.querySelector('#chatMessages .chat-msg')) {
      showWelcome();
    }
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
    addBotMessage('Welcome, **' + roleLabel + '**. I\'ll tailor my answers to what matters most to you. What would you like to know about CATSP?');

    messages.push({
      role: 'user',
      content: ROLE_PROMPTS[role] || 'Tell me about CATSP.'
    });
  };

  window.sendMessage = async function() {
    var input = document.getElementById('chatInput');
    var sendBtn = document.getElementById('chatSend');
    if (!input || !input.value.trim()) return;

    var userText = input.value.trim();
    input.value = '';

    addUserMessage(userText);
    messages.push({ role: 'user', content: userText });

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

      var assistantText = data.content && data.content[0] ? data.content[0].text : "I couldn't generate a response. Please try again.";

      messages.push({ role: 'assistant', content: assistantText });

      // Stream the text in character by character
      var chatMessages = document.getElementById('chatMessages');
      var msg = document.createElement('div');
      msg.className = 'chat-msg bot';
      chatMessages.appendChild(msg);

      streamTextToElement(msg, assistantText, function() {
        if (sendBtn) sendBtn.disabled = false;
        if (input) input.focus();
      });

      return; // Don't run finally's re-enable since streaming callback handles it

    } catch (error) {
      hideTyping();
      addBotMessage('Connection error. Please check your internet and try again.');
    }

    if (sendBtn) sendBtn.disabled = false;
    if (input) input.focus();
  };

})();
