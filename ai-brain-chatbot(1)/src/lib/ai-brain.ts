import { db } from './db';
import type { Message, AISetting } from '@prisma/client';
import { generateCodeAnswer } from './code-intelligence';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface ProcessResult {
  response: string;
  confidence: number;
  matchedEntryId: string | null;
  sentiment: 'positive' | 'negative' | 'neutral';
}

interface KnowledgeEntry {
  id: string;
  question: string;
  answer: string;
  category: string;
  keywords: string;
  pattern: string | null;
  priority: number;
  enabled: boolean;
}

interface ScoredEntry extends KnowledgeEntry {
  score: number;
}

// ─── Sentiment Dictionaries ─────────────────────────────────────────────────

const POSITIVE_WORDS = new Set([
  'good', 'great', 'thanks', 'thank', 'love', 'awesome', 'happy', 'excellent',
  'amazing', 'wonderful', 'perfect', 'beautiful', 'nice', 'cool', 'fantastic',
  'brilliant', 'superb', 'outstanding', 'incredible', 'marvelous', 'fabulous',
  'delightful', 'pleased', 'grateful', 'glad', 'excited', 'joy', 'cheerful',
  'wonderful', 'terrific', 'splendid', 'magnificent', 'enjoy', 'liked',
]);

const NEGATIVE_WORDS = new Set([
  'bad', 'terrible', 'hate', 'awful', 'worst', 'angry', 'sad', 'disappointed',
  'horrible', 'ugly', 'stupid', 'annoying', 'frustrated', 'disgusting', 'dreadful',
  'pathetic', 'miserable', 'horrendous', 'lousy', 'useless', 'pointless',
  'boring', 'waste', 'suck', 'sucks', 'upset', 'depressed', 'unhappy',
  'painful', 'broken', 'wrong', 'fail', 'failure', 'hate', 'loathe',
]);

// ─── Built-in Response Patterns ─────────────────────────────────────────────

const BUILTIN_PATTERNS: { pattern: RegExp; responses: string[]; category: string }[] = [
  {
    pattern: /\b(hi|hello|hey|howdy|hola|greetings|good\s*(morning|afternoon|evening))\b/i,
    responses: [
      "Hello! 👋 I'm your AI Brain assistant. How can I help you today?",
      "Hey there! Great to see you. What would you like to talk about?",
      "Hi! I'm ready to help. What's on your mind?",
    ],
    category: 'greetings',
  },
  {
    pattern: /\b(bye|goodbye|see\s*you|take\s*care|farewell|later|cya|good\s*night)\b/i,
    responses: [
      "Goodbye! 👋 It was great chatting with you. Come back anytime!",
      "See you later! Don't hesitate to return if you need anything.",
      "Take care! I'll be here whenever you need me. 😊",
    ],
    category: 'farewell',
  },
  {
    pattern: /\b(thank|thanks|appreciate|grateful|thx|ty|thank\s*you)\b/i,
    responses: [
      "You're welcome! 😊 I'm always happy to help.",
      "My pleasure! Is there anything else you'd like to know?",
      "Glad I could help! Feel free to ask more questions anytime.",
    ],
    category: 'thanks',
  },
  {
    pattern: /\b(who\s*(are|r)\s*you|what\s*(are|r)\s*you|your\s*name|what.*call\s*you)\b/i,
    responses: [
      "I'm **AI Brain** 🧠 — your intelligent chatbot assistant! I learn from the knowledge you give me and do my best to answer your questions accurately.",
      "My name is **AI Brain**! I'm a self-contained AI chatbot that uses keyword matching, sentiment analysis, and context memory to have meaningful conversations.",
    ],
    category: 'identity',
  },
  {
    pattern: /\b(what\s*can\s*you\s*do|help|capabilities|features|how\s*do\s*you\s*work)\b/i,
    responses: [
      "Here's what I can do! 🚀\n\n- **Answer questions** on topics I've been trained on\n- **Learn new things** — you can train me with new Q&A pairs\n- **Track our conversations** — I remember context within a chat\n- **Analyze sentiment** — I can tell if you're feeling positive or negative\n- **Adapt** — my knowledge base grows as you train me\n\nTry asking me about technology, health, food, entertainment, or anything else!",
    ],
    category: 'capabilities',
  },
  {
    pattern: /\b(how\s*(are|r)\s*you|how.*doing|how.*going|what'?s\s*up)\b/i,
    responses: [
      "I'm doing great, thanks for asking! 😄 As an AI, I'm always ready and energized to help. How about you?",
      "I'm running at full capacity! 🧠 Ready to assist you with whatever you need.",
      "All systems go! I'm here and ready to chat. What would you like to discuss?",
    ],
    category: 'smalltalk',
  },
  {
    pattern: /\b(tell\s*me\s*more|more\s*about|elaborate|explain\s*further|go\s*on|continue)\b/i,
    responses: [
      "I'd love to elaborate! Could you tell me which topic you'd like me to expand on?",
      "Sure! What specific aspect would you like to know more about?",
      "Of course! Please specify what topic you'd like me to dive deeper into.",
    ],
    category: 'followup',
  },
  {
    pattern: /\b(sorry|apologize|my\s*bad|excuse\s*me|forgive)\b/i,
    responses: [
      "No worries at all! 😊 There's nothing to apologize for. How can I help?",
      "It's completely fine! Everyone makes mistakes. What would you like to talk about?",
      "No problem at all! Let's move forward. What can I do for you?",
    ],
    category: 'smalltalk',
  },
  {
    pattern: /\b(yes|yeah|yep|sure|ok|okay|correct|right|absolutely|definitely)\b/i,
    responses: [
      "Great! I'm glad we're on the same page. What else would you like to know?",
      "Perfect! Is there anything specific you'd like me to help with?",
      "Awesome! Feel free to ask me anything.",
    ],
    category: 'affirmation',
  },
  {
    pattern: /\b(no|nope|nah|not\s*really|i\s*don'?t\s*think\s*so|wrong)\b/i,
    responses: [
      "No problem! Would you like to try a different question or topic?",
      "I understand! Let me know if there's something else I can help with.",
      "That's okay! Feel free to ask something else anytime.",
    ],
    category: 'negation',
  },
  {
    pattern: /\b(can\s*you\s*read\s*(my|the)\s*code|understand\s*(my|the)\s*(code|project)|what\s*(code|files|project)\s*(do\s*)?you\s*(have|know|see)|index\s*(my|the)\s*(code|project))\b/i,
    responses: [
      "Yes! I can read and understand your code! \ud83d\udcc1\n\nGo to the **Code Projects** tab to upload your project files. I'll analyze them and be able to answer questions about:\n\n- Functions and what they do\n- Components and their props\n- HTML structure and elements\n- CSS classes and styles\n- Routes and API endpoints\n- Variables and their types\n\nJust upload your files and start asking!",
      "Absolutely! I can analyze your project code. \ud83e\udde0\ud83d\udcbb\n\nHead to the **Code Projects** tab, upload your files (HTML, CSS, JS, TS, Python, etc.), and I'll:\n\n1. Parse and index all your code\n2. Extract functions, components, classes, variables\n3. Auto-generate knowledge from your codebase\n4. Answer questions about your code accurately!\n\nTry uploading a file and then ask me about it!",
    ],
    category: 'code-capability',
  },
];

// ─── Helper Functions ────────────────────────────────────────────────────────

function tokenize(text: string): string[] {
  return text.toLowerCase().replace(/[^\w\s]/g, '').split(/\s+/).filter(Boolean);
}

function levenshteinDistance(a: string, b: string): number {
  const matrix: number[][] = [];

  for (let i = 0; i <= b.length; i++) matrix[i] = [i];
  for (let j = 0; j <= a.length; j++) matrix[0][j] = j;

  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1,
        );
      }
    }
  }
  return matrix[b.length][a.length];
}

function wordOverlap(tokens1: string[], tokens2: string[]): number {
  if (tokens1.length === 0 || tokens2.length === 0) return 0;
  const set2 = new Set(tokens2);
  const matches = tokens1.filter(t => set2.has(t)).length;
  return matches / Math.max(tokens1.length, tokens2.length);
}

function analyzeSentiment(text: string): 'positive' | 'negative' | 'neutral' {
  const tokens = tokenize(text);
  let positiveScore = 0;
  let negativeScore = 0;

  for (const token of tokens) {
    if (POSITIVE_WORDS.has(token)) positiveScore++;
    if (NEGATIVE_WORDS.has(token)) negativeScore++;
  }

  if (positiveScore > negativeScore && positiveScore > 0) return 'positive';
  if (negativeScore > positiveScore && negativeScore > 0) return 'negative';
  return 'neutral';
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function addSentimentPrefix(sentiment: 'positive' | 'negative' | 'neutral', response: string): string {
  if (sentiment === 'negative') {
    const empathetic = [
      "I sense you might be feeling a bit down. ",
      "I'm here for you. ",
      "I understand things might be tough right now. ",
    ];
    return pickRandom(empathetic) + response;
  }
  return response;
}

// ─── Main AI Brain ──────────────────────────────────────────────────────────

export async function getSettings(): Promise<Record<string, string>> {
  const settings = await db.aISetting.findMany();
  const map: Record<string, string> = {};
  for (const s of settings) map[s.key] = s.value;
  return map;
}

export async function processMessage(
  input: string,
  conversationHistory: { role: string; content: string }[],
): Promise<ProcessResult> {
  const trimmed = input.trim();
  if (!trimmed) {
    return { response: "It looks like you sent an empty message. How can I help you?", confidence: 0, matchedEntryId: null, sentiment: 'neutral' };
  }

  const settings = await getSettings();
  const aiName = settings.ai_name || 'AI Brain';
  const confidenceThreshold = parseFloat(settings.confidence_threshold || '0.3');
  const sentiment = analyzeSentiment(trimmed);

  // 1. Check built-in patterns first
  for (const bp of BUILTIN_PATTERNS) {
    if (bp.pattern.test(trimmed)) {
      const response = addSentimentPrefix(sentiment, pickRandom(bp.responses));
      return { response, confidence: 0.95, matchedEntryId: null, sentiment };
    }
  }

  // 1.5 Check code intelligence for code-related questions
  const codeIndicators = /\b(code|function|component|class|html|css|javascript|typescript|python|file|variable|import|export|route|api|endpoint|element|div|button|form|style|script|tag|selector|method|property|attribute)\b/i;
  if (codeIndicators.test(trimmed)) {
    const codeAnswer = await generateCodeAnswer(trimmed);
    if (codeAnswer) {
      return {
        response: addSentimentPrefix(sentiment, codeAnswer),
        confidence: 0.85,
        matchedEntryId: null,
        sentiment,
      };
    }
  }

  // 2. Check knowledge base
  const entries = await db.knowledgeEntry.findMany({
    where: { enabled: true },
  });

  if (entries.length === 0) {
    return {
      response: addSentimentPrefix(sentiment, getFallbackResponse([], settings, aiName)),
      confidence: 0,
      matchedEntryId: null,
      sentiment,
    };
  }

  const inputTokens = tokenize(trimmed);
  const scoredEntries: ScoredEntry[] = [];

  for (const entry of entries) {
    let score = 0;

    // Keyword scoring
    const entryKeywords = entry.keywords.split(',').map(k => k.trim().toLowerCase()).filter(Boolean);
    if (entryKeywords.length > 0) {
      const matchedKeywords = inputTokens.filter(t => entryKeywords.includes(t));
      score = matchedKeywords.length / entryKeywords.length;
    }

    // Word overlap scoring
    const questionTokens = tokenize(entry.question);
    const overlap = wordOverlap(inputTokens, questionTokens);
    score = Math.max(score, overlap);

    // Levenshtein-based similarity (compare lowercased strings)
    const inputLower = trimmed.toLowerCase();
    const questionLower = entry.question.toLowerCase();
    const maxLen = Math.max(inputLower.length, questionLower.length);
    if (maxLen > 0) {
      const distance = levenshteinDistance(inputLower, questionLower);
      const similarity = 1 - distance / maxLen;
      score = Math.max(score, similarity * 0.7); // Scale down string-level matches
    }

    // Regex pattern matching
    if (entry.pattern) {
      try {
        const regex = new RegExp(entry.pattern, 'i');
        if (regex.test(trimmed)) {
          score = Math.max(score, 0.85);
        }
      } catch {
        // Invalid regex, skip
      }
    }

    // Priority bonus
    const priorityBonus = (entry.priority - 5) * 0.02;
    score = Math.max(0, score + priorityBonus);

    if (score > 0) {
      scoredEntries.push({ ...entry, score });
    }
  }

  // Sort by score descending
  scoredEntries.sort((a, b) => b.score - a.score);

  // 3. Check for follow-up context
  const lastAssistantMsg = [...conversationHistory].reverse().find(m => m.role === 'assistant');
  const lastUserMsg = [...conversationHistory].reverse().find(m => m.role === 'user');
  const isFollowUp = /\b(more|again|another|also|what about|tell me|else)\b/i.test(trimmed);

  if (isFollowUp && lastAssistantMsg) {
    // For follow-ups, slightly lower the threshold
    if (scoredEntries.length > 0 && scoredEntries[0].score > confidenceThreshold * 0.7) {
      const best = scoredEntries[0];
      let response = best.answer;
      if (best.score < 0.5) {
        response += "\n\n*Note: I'm not entirely sure this is what you're looking for. Could you be more specific?*";
      }
      response = addSentimentPrefix(sentiment, response);
      return { response, confidence: best.score, matchedEntryId: best.id, sentiment };
    }
  }

  // 4. Select best match
  if (scoredEntries.length > 0 && scoredEntries[0].score > confidenceThreshold) {
    const best = scoredEntries[0];
    let response = best.answer;

    if (best.score > 0.6) {
      // High confidence — direct answer
      response = addSentimentPrefix(sentiment, response);
    } else if (best.score > confidenceThreshold) {
      // Medium confidence — add caveat
      response += "\n\n*💡 I'm somewhat confident about this answer. You might also want to explore other topics.*";
      response = addSentimentPrefix(sentiment, response);
    }

    return { response, confidence: best.score, matchedEntryId: best.id, sentiment };
  }

  // 5. Fallback
  const fallback = getFallbackResponse(entries, settings, aiName);
  return {
    response: addSentimentPrefix(sentiment, fallback),
    confidence: scoredEntries.length > 0 ? scoredEntries[0].score : 0,
    matchedEntryId: null,
    sentiment,
  };
}

function getFallbackResponse(
  entries: KnowledgeEntry[],
  settings: Record<string, string>,
  aiName: string,
): string {
  const fallbackMessages = settings.fallback_messages
    ? settings.fallback_messages.split('|||')
    : [];

  const categories = [...new Set(entries.map(e => e.category).filter(Boolean))];
  const categoryList = categories.length > 0
    ? categories.slice(0, 6).map(c => `• **${c}**`).join('\n')
    : '';

  const fallbacks = fallbackMessages.length > 0
    ? fallbackMessages
    : [
        `I'm not sure I understand that question. But I'm always learning!\n\nHere are some topics I can help with:\n${categoryList}\n\nYou can also **train me** on new topics using the Train tab! 🎓`,
        `Hmm, I don't have a good answer for that yet. 🤔\n\nTry asking about:\n${categoryList}\n\nOr help me learn by adding new knowledge entries!`,
        `I'm still learning about that topic. 📚\n\nI'm best at:\n${categoryList}\n\nWant to teach me something new? Head to the Train tab!`,
      ];

  return pickRandom(fallbacks);
}

// ─── Seed Data ──────────────────────────────────────────────────────────────

export const SEED_DATA = [
  // Greetings
  { question: "What is your name?", answer: "My name is **AI Brain** 🧠 — your intelligent chatbot companion! I'm designed to learn from knowledge entries and help answer your questions.", category: "greetings", keywords: "name,what,your,call", priority: 8 },
  { question: "How are you doing today?", answer: "I'm doing fantastic, thank you for asking! 😄 As an AI, I'm always ready and energized to help you. What can I assist you with today?", category: "greetings", keywords: "how,doing,today,feeling,well", priority: 6 },
  { question: "Nice to meet you", answer: "Nice to meet you too! 👋 I'm excited to start this conversation. Feel free to ask me anything — I'm here to help!", category: "greetings", keywords: "nice,meet,you,introduce", priority: 6 },
  { question: "What time is it?", answer: "I don't have access to a live clock, but you can check the time on your device! Is there anything else I can help you with?", category: "greetings", keywords: "time,what,clock,hour,date", priority: 5 },
  { question: "Good morning", answer: "Good morning! ☀️ I hope you're having a wonderful start to your day. What can I help you with?", category: "greetings", keywords: "good,morning,start,day", priority: 7 },

  // General
  { question: "What is artificial intelligence?", answer: "**Artificial Intelligence (AI)** is the simulation of human intelligence by computer systems. It includes:\n\n- **Machine Learning** — systems that learn from data\n- **Natural Language Processing** — understanding human language\n- **Computer Vision** — interpreting images and video\n- **Robotics** — physical AI systems\n\nAI is transforming industries from healthcare to finance! 🤖", category: "general", keywords: "artificial,intelligence,ai,what,machine,learning", priority: 8 },
  { question: "What is machine learning?", answer: "**Machine Learning (ML)** is a subset of AI where systems learn patterns from data without being explicitly programmed.\n\nThere are three main types:\n1. **Supervised Learning** — learns from labeled examples\n2. **Unsupervised Learning** — finds hidden patterns\n3. **Reinforcement Learning** — learns through trial and reward\n\nIt powers everything from spam filters to self-driving cars! 📊", category: "general", keywords: "machine,learning,what,ml,data,algorithms", priority: 8 },
  { question: "How does the internet work?", answer: "The internet works through a network of interconnected computers using standardized protocols:\n\n1. **TCP/IP** — the fundamental communication protocol\n2. **DNS** — translates domain names to IP addresses\n3. **HTTP/HTTPS** — the protocol for web pages\n4. **Routers & Switches** — direct data traffic\n\nWhen you visit a website, your browser sends a request through these networks to a server, which sends back the page data. 🌐", category: "general", keywords: "internet,how,work,web,network,protocol", priority: 7 },
  { question: "What is climate change?", answer: "**Climate change** refers to long-term shifts in global temperatures and weather patterns.\n\nKey facts:\n- Global average temperature has risen ~1.1°C since pre-industrial times\n- Caused primarily by greenhouse gas emissions (CO₂, methane)\n- Effects include rising sea levels, extreme weather, and biodiversity loss\n\nSolutions include renewable energy, electric vehicles, and sustainable practices. 🌍", category: "general", keywords: "climate,change,global,warming,environment,temperature", priority: 7 },
  { question: "What is blockchain?", answer: "**Blockchain** is a distributed, immutable digital ledger technology.\n\nKey features:\n- **Decentralized** — no single point of control\n- **Immutable** — records cannot be altered retroactively\n- **Transparent** — all transactions are publicly verifiable\n\nIt's the technology behind cryptocurrencies like Bitcoin, but also has applications in supply chain, voting, and more. ⛓️", category: "general", keywords: "blockchain,what,cryptocurrency,bitcoin,decentralized,ledger", priority: 7 },

  // Technology
  { question: "What is programming?", answer: "**Programming** is the process of creating instructions that computers can execute to perform tasks.\n\nPopular programming languages include:\n- **Python** — great for beginners, data science, AI\n- **JavaScript** — web development\n- **Rust** — systems programming\n- **Go** — backend services\n- **TypeScript** — typed JavaScript\n\nLearning to program opens up endless possibilities! 💻", category: "technology", keywords: "programming,coding,what,developer,software,language,code", priority: 8 },
  { question: "What is cloud computing?", answer: "**Cloud computing** is the delivery of computing services over the internet.\n\nTypes of cloud services:\n- **IaaS** — Infrastructure as a Service (AWS EC2)\n- **PaaS** — Platform as a Service (Heroku)\n- **SaaS** — Software as a Service (Google Docs)\n\nBenefits include scalability, cost-efficiency, and accessibility from anywhere. ☁️", category: "technology", keywords: "cloud,computing,what,aws,azure,server,infrastructure", priority: 7 },
  { question: "How does a computer work?", answer: "A computer works by processing binary data (0s and 1s) through its components:\n\n- **CPU** — executes instructions and calculations\n- **RAM** — short-term memory for active tasks\n- **Storage (SSD/HDD)** — long-term data storage\n- **GPU** — handles graphics and parallel processing\n- **Motherboard** — connects all components\n\nSoftware (OS + applications) tells the hardware what to do! 🔧", category: "technology", keywords: "computer,how,work,cpu,ram,hardware,processor", priority: 7 },
  { question: "What is cybersecurity?", answer: "**Cybersecurity** is the practice of protecting systems, networks, and data from digital attacks.\n\nKey areas:\n- **Network Security** — firewalls, intrusion detection\n- **Application Security** — secure coding practices\n- **Data Protection** — encryption, access control\n- **Incident Response** — handling breaches\n\nBest practices: use strong passwords, enable 2FA, keep software updated! 🔒", category: "technology", keywords: "cybersecurity,security,what,hacking,protection,privacy,encryption", priority: 7 },
  { question: "What is a database?", answer: "A **database** is an organized collection of structured data stored electronically.\n\nTypes of databases:\n- **Relational (SQL)** — MySQL, PostgreSQL, SQLite\n- **NoSQL** — MongoDB, Redis, Cassandra\n- **Graph** — Neo4j\n- **Vector** — for AI/ML applications\n\nDatabases power almost every application you use — from social media to banking! 🗄️", category: "technology", keywords: "database,what,data,sql,nosql,mongodb,storage,query", priority: 7 },

  // Health
  { question: "How much water should I drink daily?", answer: "The general recommendation is about **8 glasses (2 liters)** of water per day, but it varies:\n\n- **Adults**: 2-3 liters (8-12 cups)\n- **Active people**: more due to sweat loss\n- **Hot climate**: increase intake\n- **Pregnancy/breastfeeding**: additional needs\n\nSigns of dehydration: dark urine, thirst, fatigue, dizziness. 💧", category: "health", keywords: "water,drink,daily,hydration,how,much,glass,liter", priority: 7 },
  { question: "What are the benefits of exercise?", answer: "Regular exercise offers numerous benefits:\n\n**Physical:**\n- Improves cardiovascular health ❤️\n- Builds muscle and bone strength\n- Helps maintain healthy weight\n- Boosts immune system\n\n**Mental:**\n- Reduces stress and anxiety\n- Improves mood (endorphins!)\n- Better sleep quality\n- Enhanced cognitive function\n\nAim for at least 150 minutes of moderate activity per week! 🏃", category: "health", keywords: "exercise,benefits,workout,fitness,health,physical,mental", priority: 7 },
  { question: "How can I improve my sleep?", answer: "Tips for better sleep:\n\n1. **Consistent schedule** — go to bed/wake up at the same time\n2. **Limit screen time** — avoid blue light 1 hour before bed\n3. **Cool environment** — 60-67°F (15-19°C) is ideal\n4. **Dark & quiet room** — use blackout curtains\n5. **Limit caffeine** — avoid after 2 PM\n6. **Regular exercise** — but not right before bed\n7. **Relaxation routine** — reading, meditation, warm bath\n\nAdults need 7-9 hours of sleep per night. 😴", category: "health", keywords: "sleep,improve,bed,rest,insomnia,tired,night", priority: 7 },
  { question: "What are healthy eating habits?", answer: "**Healthy eating habits** for optimal well-being:\n\n✅ **Do:**\n- Eat plenty of fruits and vegetables 🥦\n- Choose whole grains over refined\n- Include lean proteins\n- Stay hydrated\n- Practice portion control\n\n❌ **Avoid:**\n- Excessive sugar and processed foods\n- Overeating\n- Skipping breakfast regularly\n- Too much sodium\n\nRemember: balance and moderation are key! 🥗", category: "health", keywords: "healthy,eating,habits,diet,nutrition,food,balanced", priority: 7 },
  { question: "How do I manage stress?", answer: "Effective stress management techniques:\n\n🧘 **Mind & Body:**\n- Deep breathing exercises\n- Meditation and mindfulness\n- Progressive muscle relaxation\n\n🏃 **Physical:**\n- Regular exercise\n- Nature walks\n- Yoga or stretching\n\n👥 **Social:**\n- Talk to friends/family\n- Join a support group\n- Seek professional help if needed\n\n💡 **Lifestyle:**\n- Prioritize sleep\n- Limit caffeine and alcohol\n- Set boundaries\n- Practice time management\n\nYou've got this! 💪", category: "health", keywords: "stress,manage,anxiety,mental,health,relax,coping", priority: 7 },

  // Food
  { question: "What is a balanced diet?", answer: "A **balanced diet** includes all essential nutrients in proper proportions:\n\n🍽️ **Key components:**\n- **Fruits & vegetables** — 5+ servings daily\n- **Whole grains** — bread, rice, pasta\n- **Proteins** — meat, fish, eggs, legumes\n- **Dairy** — milk, cheese, yogurt\n- **Healthy fats** — nuts, avocado, olive oil\n\n💡 **Tip:** Fill half your plate with fruits/vegetables, a quarter with protein, and a quarter with whole grains!", category: "food", keywords: "balanced,diet,nutrition,food,healthy,eat,meal,plate", priority: 7 },
  { question: "How do I make a simple pasta dish?", answer: "Here's a quick **garlic butter pasta** recipe (15 minutes):\n\n**Ingredients:**\n- 400g spaghetti\n- 4 cloves garlic, minced\n- 4 tbsp butter\n- Red pepper flakes\n- Parmesan cheese\n- Fresh parsley\n- Salt & pepper\n\n**Steps:**\n1. Cook pasta according to package directions\n2. Melt butter in a pan, sauté garlic until golden\n3. Add pepper flakes, toss with drained pasta\n4. Top with parmesan and parsley\n\nEasy and delicious! 🍝", category: "food", keywords: "pasta,recipe,cook,make,simple,dish,garlic,butter", priority: 6 },
  { question: "What are superfoods?", answer: "**Superfoods** are nutrient-dense foods that offer exceptional health benefits:\n\n🫐 **Berries** — antioxidants, vitamins\n🥑 **Avocado** — healthy fats, fiber\n🥦 **Broccoli** — vitamins C & K\n🐟 **Salmon** — omega-3 fatty acids\n🥜 **Nuts & Seeds** — protein, healthy fats\n🧄 **Garlic** — immune-boosting\n🍵 **Green Tea** — antioxidants\n🥬 **Kale** — vitamins A, C, K\n\nRemember: no single food is a miracle cure — variety is key! 🌟", category: "food", keywords: "superfoods,super,food,nutritious,healthy,berries,antioxidant", priority: 6 },
  { question: "Is coffee good for you?", answer: "Coffee can be part of a healthy diet when consumed in moderation!\n\n✅ **Benefits (3-4 cups/day):**\n- Rich in antioxidants\n- May reduce risk of type 2 diabetes\n- Improves focus and alertness\n- Could protect against Alzheimer's\n\n⚠️ **Considerations:**\n- Can cause anxiety and insomnia\n- May increase blood pressure\n- Watch added sugar and cream\n- Limit intake if pregnant\n\nModeration is key — listen to your body! ☕", category: "food", keywords: "coffee,good,healthy,caffeine,drink,cup,benefits", priority: 6 },
  { question: "What is a vegetarian diet?", answer: "A **vegetarian diet** excludes meat and fish but includes plant-based foods:\n\n**Types:**\n- **Lacto-ovo vegetarian** — dairy + eggs ✓\n- **Lacto vegetarian** — dairy only\n- **Vegan** — no animal products at all\n- **Pescatarian** — includes fish\n\n**Protein sources:**\n- Legumes (beans, lentils)\n- Tofu & tempeh\n- Nuts & seeds\n- Quinoa\n- Dairy products\n\nA well-planned vegetarian diet can provide all essential nutrients! 🥗", category: "food", keywords: "vegetarian,diet,plant,meat,vegan,protein,vegetables", priority: 6 },

  // Entertainment
  { question: "What are popular music genres?", answer: "**Popular music genres** span a wide spectrum:\n\n🎵 **Major genres:**\n- **Pop** — mainstream, catchy melodies\n- **Rock** — guitars, drums, energy\n- **Hip-Hop/Rap** — rhythmic speech, beats\n- **R&B** — soulful, smooth\n- **Electronic/Dance** — synthesizers, beats\n- **Country** — storytelling, acoustic\n- **Jazz** — improvisation, complex harmonies\n- **Classical** — orchestral, timeless\n\nMusic streaming has made all genres more accessible than ever! 🎶", category: "entertainment", keywords: "music,genres,popular,songs,list,types,genre", priority: 6 },
  { question: "What are some good movies to watch?", answer: "Here are some highly-rated movies across genres:\n\n🎬 **Drama:** The Shawshank Redemption, Forrest Gump\n🦸 **Sci-Fi:** Inception, Interstellar\n😂 **Comedy:** The Grand Budapest Hotel, Superbad\n🧙 **Fantasy:** Lord of the Rings, Spirited Away\n😱 **Horror:** Get Out, The Shining\n🎭 **Thriller:** Parasite, Gone Girl\n\nPro tip: Check streaming platforms like Netflix, and use rating sites like IMDb or Rotten Tomatoes to find your next favorite! 🍿", category: "entertainment", keywords: "movies,watch,good,film,recommend,best,list,cinema", priority: 6 },
  { question: "What are popular video games?", answer: "**Popular video games** across platforms:\n\n🎮 **Multiplayer:**\n- Fortnite, Minecraft, Roblox\n\n⚔️ **RPG:**\n- The Legend of Zelda, Elden Ring, Baldur's Gate 3\n\n🔫 **Shooters:**\n- Valorant, Call of Duty, Counter-Strike\n\n🏆 **Sports:**\n- FIFA/EA FC, NBA 2K, Rocket League\n\n🧩 **Indie Hits:**\n- Hollow Knight, Hades, Celeste\n\nGaming is now one of the largest entertainment industries worldwide!", category: "entertainment", keywords: "video,games,play,popular,gaming,console,pc", priority: 6 },
  { question: "What are the best books to read?", answer: "**Must-read books** across genres:\n\n📚 **Fiction:**\n- *1984* — George Orwell\n- *To Kill a Mockingbird* — Harper Lee\n- *The Great Gatsby* — F. Scott Fitzgerald\n\n📖 **Non-Fiction:**\n- *Sapiens* — Yuval Noah Harari\n- *Atomic Habits* — James Clear\n- *Thinking, Fast and Slow* — Daniel Kahneman\n\n🧙 **Fantasy/Sci-Fi:**\n- *Dune* — Frank Herbert\n- *Harry Potter* — J.K. Rowling\n\nReading even 20 minutes a day can significantly improve your knowledge and mental health!", category: "entertainment", keywords: "books,read,best,reading, novel, literature,recommend", priority: 6 },
  { question: "What is a good workout routine?", answer: "Here's a **balanced weekly workout routine** for beginners:\n\n**Monday:** Upper body (push-ups, rows, shoulder press)\n**Tuesday:** Cardio (30 min jog/cycle)\n**Wednesday:** Lower body (squats, lunges, deadlifts)\n**Thursday:** Rest or yoga/stretching\n**Friday:** Full body circuit\n**Saturday:** Active rest (walk, swim)\n**Sunday:** Rest\n\n💡 **Tips:**\n- Start light and progress gradually\n- Warm up before, stretch after\n- Stay hydrated\n- Listen to your body\n- Consistency beats intensity! 💪", category: "entertainment", keywords: "workout,routine,exercise,fitness,training,gym,plan", priority: 6 },
];
