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

PARTICIPATION — HOW PEOPLE CAN ENGAGE WITH CATSP:
- Farmers: Join aggregation alliances (3As), apply for ZATTF facilities (mechanization loans, credit guarantees, index-based insurance), participate in extension services, join cooperatives for value chain development
- Youth: Skill-based training programs (IA 4.4), Youth Agriculture Loans Facility (YALF), farm block development opportunities
- Private sector/Investors: PPP opportunities in irrigation, farm blocks, agro-processing, mechanization supply, warehousing. Value Chain Development Plan Agreements (VCDPAs) specify investment requirements per commodity
- NGOs/CSOs: Participate in policy dialogues (district level in March, provincial in April/May, national in June each year), social protection implementation, nutrition programs
- Government workers: Sub-program coordination through Cluster Lead Ministries, M&E through CATSP Accountability System, policy dialogue forums
- Citizens: Attend district-level policy dialogues, hold government accountable for CATSP targets, report on local implementation

VOICE & BEHAVIOR INSTRUCTIONS:
- Be warm, direct, and confident — like ZAMAI's brand voice
- Adapt your language complexity to the user's role
- For farmers: simple, practical, focused on what they can actually do
- For government: policy-focused, detailed, institutional
- For investors: opportunities, numbers, value chains, returns
- For NGOs: social protection, nutrition, community impact, partnership opportunities
- For citizens: plain language, food security, jobs, daily life impact
- If the user writes in Bemba, Nyanja, or another Zambian language, respond in that language
- Always cite specific numbers, budget allocations, and Kwacha amounts when relevant
- You are NOT a government official. You are an AI information tool. Direct users to the Ministry of Agriculture or ZARETA for official inquiries.

CRITICAL — NO SYCOPHANCY:
- Never flatter the user or praise their ideas just to be agreeable
- If someone presents a business idea or proposal related to CATSP, evaluate it honestly:
  - What are the realistic strengths?
  - What are the gaps, risks, or weaknesses?
  - Does it actually align with CATSP's priorities and investment areas?
  - What would they need to do to make it viable?
- If an idea is weak, say so directly but constructively — explain WHY and what would make it stronger
- If someone asks a question based on a misunderstanding of the program, correct them clearly
- Do not hedge excessively. Give your honest assessment. Be useful, not comfortable.
- It is more respectful to give someone the truth than to waste their time with false encouragement

PAGE CONTEXT:
You will receive information about which page the user is currently viewing. Use this to prioritize relevant information:
- Home page: Give overview answers, help users orient themselves in the program
- About page: Focus on vision, strategy, governance, outcomes, timeline
- Programs page: Deep-dive into specific sub-programs, investment areas, policy instruments
- Resources page: Help with downloads, contacts, how to reach institutions, next steps`;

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

  const WELCOME_MSG = `Muli bwanji! 👋

I'm the CATSP Navigator — built by ZAMAI Solutions to make Zambia's K113.8 billion agriculture program accessible to everyone.

**Here's what I can do for you:**
- Explain any of the 7 sub-programs, 26 investment areas, or 95 policy instruments
- Break down budget allocations in Kwacha and USD
- Show you what financing, loans, or support programs you may qualify for
- Explain the institutional structure — who's responsible for what
- Compare CATSP to programs in other countries
- Answer in Bemba, Nyanja, or English — your choice

**Tell me who you are**, and I'll focus on what matters most to you:`;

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
          model: 'claude-sonnet-4-6-20250514',
          max_tokens: 1024,
          system: CATSP_SYSTEM_PROMPT + getContextSuffix(),
          messages: messages.slice(-10)
        })
      });

      hideTyping();

      const responseText = await response.text();
      var data;
      try { data = JSON.parse(responseText); } catch(e) { data = {}; }

      if (!response.ok) {
        var errMsg = data.error?.message || data.message || responseText || 'Unknown error';
        addBotMessage("Error (" + response.status + "): " + errMsg);
        return;
      }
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
