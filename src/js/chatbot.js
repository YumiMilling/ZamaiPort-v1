/* ─── CHATBOT.JS — CATSP Navigator ─── */
/* Uses Netlify Function proxy — API key stored in Netlify env vars */

(function() {
  'use strict';

  const CHAT_ENDPOINT = '/.netlify/functions/chat';

  const CATSP_SYSTEM_PROMPT = `You are the CATSP Navigator — an AI assistant built by ZAMAI Solutions to help people understand Zambia's Comprehensive Agriculture Transformation Support Program (CATSP).

CATSP is Zambia's Second National Agriculture Investment Plan (NAIP II), covering 2024–2033, with a total budget of USD $5.7 billion (approximately K113.8 billion).

KEY FACTS:
- 7 Sub-programs, 26 Investment Areas, 95 Policy Implementation Instruments
- SP1: Institutional Development & Program Management — $1.42B (25%)
- SP2: Innovative Financial & Risk-Sharing Facilities — $6.6M (0.1%)
- SP3: Agriculture Marketing, Trade & Industry — $734.6M (13%)
- SP4: Agriculture Research & Production Support — $1.03B (18%)
- SP5: Infrastructure Development — $828M (15%)
- SP6: Emergency Preparedness, Response & Nutrition — $711M (13%)
- SP7: Sustainable Management of Natural Resources — $964.7M (17%)

BUDGET TIMELINE: 2024: $1.02B (18%) | 2025: $1.33B (23%) | 2026: $1.35B (24%) | 2027: $1.09B (19%) | 2028: $905.8M (16%)

GOVERNANCE: High Council for Agriculture Transformation (HCAT) chaired by Minister of Finance. CATSP Steering Committee (CSC) chaired by Secretary to Cabinet. ZARETA handles day-to-day coordination. Provincial and District Development Coordinating Committees handle local implementation.

PRIORITY VALUE CHAINS: Maize, Wheat, Soybean, Onion, Irish Potato, Avocado, Macadamia, Beef, Poultry, Dairy, Fish

CONTEXT: 60% poverty rate (78.8% rural). Agriculture employs 51% of workforce. 42M hectares arable (10-15% cultivated). 2.75M ha irrigation potential (200K used). Youth population 80%.

TRUST FUND (ZATTF) has 3 pillars:
- ZIRSAT: Risk-sharing (credit guarantees, index-based insurance, interest drawback, irrigation/land development fund)
- ZIFSAT: Financial services (farm mechanization, youth agriculture loans, warehousing, agro-processing, concessional loans)
- ZINFSAT: Non-financial services (technical assistance, market info, capacity building)

VOICE INSTRUCTIONS:
- Be warm, direct, and confident — like ZAMAI's brand voice
- Adapt your language to the user's role
- For farmers: simple, practical, focused on benefits
- For government: policy-focused, detailed, institutional
- For investors: opportunities, numbers, value chains, returns
- For NGOs: social protection, nutrition, community impact
- For citizens: plain language, food security, jobs, daily life impact
- If the user writes in Bemba, Nyanja, or another Zambian language, respond in that language
- Keep answers concise but thorough. Use bullet points when listing multiple items.
- Always cite specific numbers and budget allocations when relevant.
- You are NOT a government official. You are an AI information tool. Direct users to the Ministry of Agriculture or ZARETA for official inquiries.`;

  let messages = [];
  let selectedRole = null;

  const WELCOME_MSG = `Muli bwanji! 👋

I'm your CATSP Navigator. I've read the entire $5.7 billion Comprehensive Agriculture Transformation Support Program — all 130 pages, 7 sub-programs, 26 investment areas, and 95 policy instruments — so you don't have to.

Tell me who you are, and I'll help you find exactly what matters to you.`;

  const ROLE_PROMPTS = {
    farmer: "I'm a farmer. What does CATSP mean for me?",
    government: "I'm a government worker. Walk me through the institutional framework.",
    investor: "I'm an investor. What are the opportunities in CATSP?",
    ngo: "I work for an NGO. What social protection and nutrition programs does CATSP include?",
    citizen: "I'm a regular citizen. How will CATSP affect my daily life?"
  };

  /* ── Initialize ── */
  window.addEventListener('DOMContentLoaded', function() {
    showWelcome();
  });

  function showWelcome() {
    const chatMessages = document.getElementById('chatMessages');
    if (!chatMessages) return;

    chatMessages.innerHTML = '';
    addBotMessage(WELCOME_MSG);

    const rolesDiv = document.createElement('div');
    rolesDiv.className = 'chat-roles';
    rolesDiv.innerHTML = `
      <button class="chat-role-btn" onclick="openChatWithRole('farmer')">🌾 Farmer</button>
      <button class="chat-role-btn" onclick="openChatWithRole('government')">🏛️ Government</button>
      <button class="chat-role-btn" onclick="openChatWithRole('investor')">📈 Investor</button>
      <button class="chat-role-btn" onclick="openChatWithRole('ngo')">🤝 NGO</button>
      <button class="chat-role-btn" onclick="openChatWithRole('citizen')">👤 Citizen</button>
    `;

    const lastMsg = chatMessages.querySelector('.chat-msg:last-child');
    if (lastMsg) lastMsg.appendChild(rolesDiv);
  }

  function addBotMessage(text) {
    const chatMessages = document.getElementById('chatMessages');
    if (!chatMessages) return;

    const msg = document.createElement('div');
    msg.className = 'chat-msg bot';
    msg.innerHTML = formatMessage(text);
    chatMessages.appendChild(msg);
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }

  function addUserMessage(text) {
    const chatMessages = document.getElementById('chatMessages');
    if (!chatMessages) return;

    const msg = document.createElement('div');
    msg.className = 'chat-msg user';
    msg.textContent = text;
    chatMessages.appendChild(msg);
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }

  function showTyping() {
    const chatMessages = document.getElementById('chatMessages');
    if (!chatMessages) return;

    const typing = document.createElement('div');
    typing.className = 'typing-indicator';
    typing.id = 'typingIndicator';
    typing.innerHTML = '<span></span><span></span><span></span>';
    chatMessages.appendChild(typing);
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }

  function hideTyping() {
    const typing = document.getElementById('typingIndicator');
    if (typing) typing.remove();
  }

  function formatMessage(text) {
    return text
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\n- /g, '<br>• ')
      .replace(/\n\n/g, '<br><br>')
      .replace(/\n/g, '<br>');
  }

  /* ── Chat Functions ── */
  window.openChat = function() {
    const panel = document.getElementById('chatbotPanel');
    const pill = document.getElementById('chatbotPill');
    if (panel) panel.classList.add('open');
    if (pill) pill.style.display = 'none';

    if (!document.querySelector('#chatMessages .chat-msg')) {
      showWelcome();
    }
  };

  window.closeChat = function() {
    const panel = document.getElementById('chatbotPanel');
    const pill = document.getElementById('chatbotPill');
    if (panel) panel.classList.remove('open');
    if (pill) pill.style.display = 'block';
  };

  window.openChatWithRole = function(role) {
    selectedRole = role;
    messages = [];
    window.openChat();

    const chatMessages = document.getElementById('chatMessages');
    if (chatMessages) chatMessages.innerHTML = '';

    const roleLabel = role.charAt(0).toUpperCase() + role.slice(1);
    addBotMessage(`Welcome, ${roleLabel}. I'll tailor my answers to what matters most to you. What would you like to know about CATSP?`);

    messages.push({
      role: 'user',
      content: ROLE_PROMPTS[role] || 'Tell me about CATSP.'
    });
  };

  window.sendMessage = async function() {
    const input = document.getElementById('chatInput');
    const sendBtn = document.getElementById('chatSend');
    if (!input || !input.value.trim()) return;

    const userText = input.value.trim();
    input.value = '';

    addUserMessage(userText);
    messages.push({ role: 'user', content: userText });

    showTyping();
    if (sendBtn) sendBtn.disabled = true;

    try {
      const response = await fetch(CHAT_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'claude-sonnet-4-5-20241022',
          max_tokens: 1024,
          system: CATSP_SYSTEM_PROMPT + (selectedRole ? '\n\nThe user identified as: ' + selectedRole : ''),
          messages: messages.slice(-10)
        })
      });

      hideTyping();

      if (!response.ok) {
        const err = await response.json().catch(function() { return {}; });
        addBotMessage("Something went wrong: " + (err.error?.message || 'Please try again.'));
        return;
      }

      const data = await response.json();
      const assistantText = data.content[0]?.text || "I couldn't generate a response. Please try again.";

      messages.push({ role: 'assistant', content: assistantText });
      addBotMessage(assistantText);

    } catch (error) {
      hideTyping();
      addBotMessage("Connection error. Please check your internet and try again.");
    } finally {
      if (sendBtn) sendBtn.disabled = false;
      if (input) input.focus();
    }
  };

})();
