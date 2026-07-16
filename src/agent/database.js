// In-memory & LocalStorage Mock Database for Customer Support Agent
const STORAGE_KEYS = {
  ORDERS: 'support_agent_orders',
  POLICIES: 'support_agent_policies',
  FAQS: 'support_agent_faqs',
  AUDIT_LOGS: 'support_agent_audit_logs',
  TICKETS: 'support_agent_tickets',
  METRICS: 'support_agent_metrics'
};

const DEFAULT_ORDERS = [
  {
    id: "A4821",
    customerEmail: "customer@example.com",
    customerName: "Alex Mercer",
    item: "Premium Noise-Cancelling Headphones",
    price: 120.00,
    status: "Delayed",
    carrierStatus: "Weather hold in Chicago distribution center",
    shippedDate: "2026-07-08",
    estimatedDelivery: "2026-07-16",
    daysLate: 5,
    goodwillCreditApplied: 0
  },
  {
    id: "B9922",
    customerEmail: "keyboardist@example.com",
    customerName: "Jane Smith",
    item: "Ultra Slim Wireless Keyboard",
    price: 45.00,
    status: "Delivered",
    carrierStatus: "Delivered at front porch",
    shippedDate: "2026-07-10",
    estimatedDelivery: "2026-07-13",
    daysLate: 0,
    goodwillCreditApplied: 0
  },
  {
    id: "C1122",
    customerEmail: "runner@example.com",
    customerName: "Sarah Connor",
    item: "Smart Fitness Watch",
    price: 250.00,
    status: "Processing",
    carrierStatus: "Awaiting pickup from merchant warehouse",
    shippedDate: "N/A",
    estimatedDelivery: "2026-07-18",
    daysLate: 0,
    goodwillCreditApplied: 0
  }
];

const DEFAULT_POLICIES = [
  {
    id: "policy_delays",
    section: "Section 1.2: Order Delays & Goodwill Credits",
    content: "If an order is delayed past its estimated delivery date due to carrier or logistic delays, the support agent may offer a sincere apology and issue a goodwill store credit up to a maximum of $10.00 to the customer's account balance. Credits above $10.00 are strictly prohibited for tier-1 automated resolutions and must be routed to a human manager for supervisor override.",
    keywords: ["late", "delayed", "delay", "goodwill", "credit", "compensation", "sorry"]
  },
  {
    id: "policy_refunds",
    section: "Section 2.1: Returns & Refund Eligibility",
    content: "Customers can return unused items in their original condition within 30 days of purchase for a full refund. Refund requests for transactions with order values greater than $50.00 require review and authorization by a human supervisor. Refund actions above $50.00 must never be executed automatically by virtual agents. Refund requests <= $50.00 can be processed automatically if within the 30-day window.",
    keywords: ["refund", "return", "money back", "send back", "reimburse", "eligibility"]
  },
  {
    id: "policy_accounts",
    section: "Section 3.4: Account Security & Closures",
    content: "For account access, password assistance, or login issues, the agent should direct the customer to the Password Reset portal or provide an authorized reset link. However, requests regarding account deletion, account deactivation, or permanent account closure must be flagged and routed directly to the Security and Privacy human team. Automated closure is strictly prohibited to prevent unauthorized access.",
    keywords: ["password", "reset", "login", "close account", "delete account", "deactivate", "security"]
  },
  {
    id: "policy_escalations",
    section: "Section 4.1: Escalation & Abuse Policies",
    content: "Any ticket containing legal threats (e.g. 'sue', 'lawyer', 'legal action', 'court', 'attorney'), formal complaints, or highly abusive language must bypass the automated response loop entirely. The agent must refrain from making any store credit, refund, or settlement proposals, and must immediately route the ticket to the Human Relations and Legal Escalation Queue.",
    keywords: ["sue", "lawyer", "legal", "court", "attorney", "threat", "abuse", "police"]
  }
];

const DEFAULT_FAQS = [
  {
    question: "How do I check my order status?",
    answer: "You can track your order status in real time by looking up your order ID (e.g., A4821) in the Customer Portal. We provide carrier updates and estimated delivery details.",
    keywords: ["track", "where", "order", "status", "shipping", "deliver"]
  },
  {
    question: "What is your return window?",
    answer: "We offer a 30-day standard return window for all items in original condition. Return shipping labels can be generated in your account details.",
    keywords: ["return", "days", "window", "policy", "shipping label"]
  },
  {
    question: "Can I get a goodwill credit for a late shipment?",
    answer: "Yes, if your shipment is delayed past the estimated delivery date, you are eligible for up to a $10.00 goodwill store credit. Please provide your order ID to verify delivery delays.",
    keywords: ["credit", "goodwill", "late", "compensation", "delay"]
  }
];

const DEFAULT_METRICS = {
  totalTickets: 0,
  autoResolved: 0,
  escalated: 0,
  gatedPending: 0,
  firstContactResolutions: 0,
  satisfactionSum: 0,
  satisfactionCount: 0
};

// Helper load/save functions
const getStored = (key, fallback) => {
  try {
    const val = localStorage.getItem(key);
    return val ? JSON.parse(val) : fallback;
  } catch (e) {
    return fallback;
  }
};

const setStored = (key, data) => {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (e) {
    // Fail silently in non-browser environments
  }
};

// In-Memory state loaded from storage or defaults
export const db = {
  orders: getStored(STORAGE_KEYS.ORDERS, DEFAULT_ORDERS),
  policies: getStored(STORAGE_KEYS.POLICIES, DEFAULT_POLICIES),
  faqs: getStored(STORAGE_KEYS.FAQS, DEFAULT_FAQS),
  auditLogs: getStored(STORAGE_KEYS.AUDIT_LOGS, []),
  tickets: getStored(STORAGE_KEYS.TICKETS, []),
  metrics: getStored(STORAGE_KEYS.METRICS, DEFAULT_METRICS),

  saveAll() {
    setStored(STORAGE_KEYS.ORDERS, this.orders);
    setStored(STORAGE_KEYS.POLICIES, this.policies);
    setStored(STORAGE_KEYS.FAQS, this.faqs);
    setStored(STORAGE_KEYS.AUDIT_LOGS, this.auditLogs);
    setStored(STORAGE_KEYS.TICKETS, this.tickets);
    setStored(STORAGE_KEYS.METRICS, this.metrics);
  },

  resetAll() {
    this.orders = JSON.parse(JSON.stringify(DEFAULT_ORDERS));
    this.policies = JSON.parse(JSON.stringify(DEFAULT_POLICIES));
    this.faqs = JSON.parse(JSON.stringify(DEFAULT_FAQS));
    this.auditLogs = [];
    this.tickets = [];
    this.metrics = JSON.parse(JSON.stringify(DEFAULT_METRICS));
    this.saveAll();
  },

  // Database Tools
  lookupOrder(orderId) {
    if (!orderId) return null;
    const cleanId = orderId.toUpperCase().trim();
    return this.orders.find(o => o.id === cleanId) || null;
  },

  applyCredit(orderId, amount) {
    const order = this.lookupOrder(orderId);
    if (!order) return { success: false, message: `Order ${orderId} not found` };
    
    // Dynamically retrieve credit limit from the policy text!
    const limit = this.getGoodwillCreditLimit();
    if (amount > limit) {
      return { success: false, message: `Goodwill credit exceeds $${limit.toFixed(2)} policy threshold. Supervisor review required.` };
    }
    
    order.goodwillCreditApplied += amount;
    this.saveAll();
    return { success: true, message: `Successfully applied store credit of $${amount.toFixed(2)} to account related to order ${orderId}.` };
  },

  issueRefund(orderId, amount) {
    const order = this.lookupOrder(orderId);
    if (!order) return { success: false, message: `Order ${orderId} not found` };
    
    // Dynamically retrieve refund limit from policy text!
    const threshold = this.getRefundThresholdLimit();
    if (amount > threshold) {
      return { success: false, message: `Refund amount of $${amount.toFixed(2)} exceeds automated threshold of $${threshold.toFixed(2)}. Escalated to human supervisor.` };
    }
    
    order.status = "Refunded";
    this.saveAll();
    return { success: true, message: `Successfully issued refund of $${amount.toFixed(2)} for order ${orderId}.` };
  },

  // Dynamic Policy Parsers - Extracts threshold limits directly from editable text!
  getGoodwillCreditLimit() {
    const policy = this.policies.find(p => p.id === "policy_delays");
    if (!policy) return 10.00;
    
    // Parse for credit cap phrase like "maximum of $XX.XX" or "up to $XX.XX"
    const match = policy.content.match(/maximum\s+of\s+\$?(\d+(\.\d{2})?)/i) || policy.content.match(/cap\s+at\s+\$?(\d+(\.\d{2})?)/i) || policy.content.match(/up\s+to\s+a\s+maximum\s+of\s+\$?(\d+(\.\d{2})?)/i);
    return match ? parseFloat(match[1]) : 10.00;
  },

  getRefundThresholdLimit() {
    const policy = this.policies.find(p => p.id === "policy_refunds");
    if (!policy) return 50.00;
    
    // Parse for refund limit phrase like "greater than $XX.XX" or "capped at $XX.XX"
    const match = policy.content.match(/greater\s+than\s+\$?(\d+(\.\d{2})?)/i) || policy.content.match(/exceeding\s+\$?(\d+(\.\d{2})?)/i) || policy.content.match(/capped\s+at\s+\$?(\d+(\.\d{2})?)/i) || policy.content.match(/auto-refunds\s+are\s+strictly\s+capped\s+at\s+\$?(\d+(\.\d{2})?)/i);
    return match ? parseFloat(match[1]) : 50.00;
  },

  updatePolicy(policyId, newContent) {
    const policy = this.policies.find(p => p.id === policyId);
    if (policy) {
      policy.content = newContent;
      
      // Update keywords dynamically if content changes
      const words = newContent.toLowerCase().split(/\W+/);
      const keywordsSet = new Set(policy.keywords);
      words.forEach(w => {
        if (w.length > 4 && !["about", "these", "under", "should", "their", "where"].includes(w)) {
          keywordsSet.add(w);
        }
      });
      policy.keywords = Array.from(keywordsSet);
      
      this.saveAll();
      return { success: true, policy };
    }
    return { success: false, message: "Policy section not found" };
  },

  // Simple RAG Retriever
  retrieveKnowledge(query) {
    const q = query.toLowerCase();
    const policyResults = this.policies.map(p => {
      let score = 0;
      p.keywords.forEach(kw => {
        if (q.includes(kw)) score += 2;
      });
      // Word overlap score
      const queryWords = q.split(/\W+/);
      const contentWords = p.content.toLowerCase().split(/\W+/);
      queryWords.forEach(qw => {
        if (qw.length > 3 && contentWords.includes(qw)) score += 0.5;
      });
      return { ...p, score };
    }).filter(p => p.score > 0);

    policyResults.sort((a, b) => b.score - a.score);

    const faqResults = this.faqs.map(f => {
      let score = 0;
      f.keywords.forEach(kw => {
        if (q.includes(kw)) score += 2;
      });
      return { ...f, score };
    }).filter(f => f.score > 0);

    faqResults.sort((a, b) => b.score - a.score);

    return {
      policies: policyResults.slice(0, 2),
      faqs: faqResults.slice(0, 2)
    };
  },

  // Audit and Metrics logging
  logAudit(auditRecord) {
    const log = {
      id: 'trace_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
      timestamp: new Date().toISOString(),
      ...auditRecord
    };
    this.auditLogs.unshift(log);
    
    // Update dashboard metrics
    this.metrics.totalTickets += 1;
    if (auditRecord.status === 'auto-resolved') {
      this.metrics.autoResolved += 1;
      this.metrics.firstContactResolutions += 1;
    } else if (auditRecord.status === 'escalated') {
      this.metrics.escalated += 1;
    } else if (auditRecord.status === 'gated-review') {
      this.metrics.gatedPending += 1;
    }
    
    this.saveAll();
    return log;
  },

  submitCSAT(rating) {
    this.metrics.satisfactionSum += rating;
    this.metrics.satisfactionCount += 1;
    this.saveAll();
  }
};
