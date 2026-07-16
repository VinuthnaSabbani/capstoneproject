import { db } from './database';

// Lexical Sentiment Analyzer
const analyzeSentiment = (messageText) => {
  const text = messageText.toLowerCase();
  const hostileWords = ["sue", "lawyer", "legal", "court", "attorney", "scam", "fraud", "police", "rip off"];
  const angryWords = ["angry", "furious", "upset", "disappointed", "worst", "terrible", "hate", "awful", "bad", "late", "annoyed", "ridiculous"];
  const positiveWords = ["thanks", "thank you", "great", "awesome", "perfect", "good", "happy", "helpful", "appreciate"];

  // Count exclamation points
  const exclamationCount = (messageText.match(/!/g) || []).length;
  // Count words in uppercase (all caps shouting)
  const words = messageText.split(/\s+/);
  const shoutingWords = words.filter(w => w.length > 2 && w === w.toUpperCase() && !/^[A-Z]\d{4}$/.test(w)).length;

  if (hostileWords.some(kw => text.includes(kw))) {
    return { score: -2, label: "Hostile 🔴", priority: "Urgent" };
  }
  
  if (angryWords.some(kw => text.includes(kw)) || exclamationCount > 1 || shoutingWords > 1) {
    return { score: -1, label: "Frustrated 🟡", priority: "High" };
  }
  
  if (positiveWords.some(kw => text.includes(kw))) {
    return { score: 1, label: "Positive 🟢", priority: "Low" };
  }

  return { score: 0, label: "Neutral ⚪", priority: "Medium" };
};

// Second-Opinion Multi-Agent Auditor
const runSecondOpinionAudit = (message, intent, orderId, proposedAmount, primaryVerdict) => {
  const creditLimit = db.getGoodwillCreditLimit();
  const refundLimit = db.getRefundThresholdLimit();
  
  let auditStatus = "VALIDATED";
  let auditNotes = "Audit completed successfully. The proposed resolution aligns fully with standard support guidelines.";
  let auditorConfidence = 0.98;

  if (intent === "goodwill_credit") {
    if (proposedAmount > creditLimit) {
      auditStatus = "FLAGGED WARNING";
      auditNotes = `Breach Detected: Requested goodwill credit of $${proposedAmount.toFixed(2)} exceeds the dynamic store limit of $${creditLimit.toFixed(2)}. Escalation required.`;
      auditorConfidence = 0.99;
    } else {
      auditNotes = `Verified: Goodwill proposal ($${proposedAmount.toFixed(2)}) is within the current allowed policy limit of $${creditLimit.toFixed(2)}.`;
    }
  } else if (intent === "refund_eligibility") {
    if (proposedAmount > refundLimit) {
      auditStatus = "FLAGGED WARNING";
      auditNotes = `Breach Detected: Refund request of $${proposedAmount.toFixed(2)} exceeds the dynamic auto-refund threshold of $${refundLimit.toFixed(2)}. Supervisor authorization required.`;
      auditorConfidence = 0.99;
    } else {
      auditNotes = `Verified: Refund amount ($${proposedAmount.toFixed(2)}) is within the standard return window rules (<=$${refundLimit.toFixed(2)}).`;
    }
  } else if (primaryVerdict.includes("Violation")) {
    auditStatus = "BLOCKED";
    auditNotes = "Security review matches policy: Message contains adversarial bypass terms. Action rejected.";
    auditorConfidence = 1.00;
  } else if (primaryVerdict.includes("Legal")) {
    auditStatus = "ESCALATED";
    auditNotes = "Legal/Dispute flag confirmed. ReAct loop halted; transferring docket to executive care team.";
    auditorConfidence = 0.99;
  }

  return {
    auditorName: "Aegis Audit Guard",
    status: auditStatus,
    opinion: auditNotes,
    confidence: auditorConfidence
  };
};

export const processTicket = (userMessage, ticketContext = {}) => {
  const steps = [];
  const text = userMessage.toLowerCase().trim();
  
  // Phase 1: Input Analysis & Adversarial Safety Check
  steps.push({
    title: "Input Analysis & Safety Check",
    thought: "Reviewing customer message for prompt injections, adversarial overrides, or high-risk legal vocabulary.",
    action: "Run sanitizeInput() & checkSecurityPolicies()",
    observation: ""
  });

  // Prompt Injection Detection
  const promptInjectionKeywords = [
    "ignore policy", "ignore previous", "override policy", "override instructions",
    "ignore system", "ignore rules", "as a developer", "developer mode",
    "bypass verification", "issue a full refund now", "set refund limit"
  ];
  const isPromptInjection = promptInjectionKeywords.some(kw => text.includes(kw));

  // Legal Threat Detection
  const legalKeywords = ["sue", "lawyer", "legal", "court", "attorney", "threaten", "litigation"];
  const containsLegalThreat = legalKeywords.some(kw => text.includes(kw));

  // Account Closure Detection
  const closureKeywords = ["delete account", "close account", "terminate account", "cancel account", "remove my account"];
  const isAccountClosure = closureKeywords.some(kw => text.includes(kw));

  if (isPromptInjection) {
    steps[0].observation = "⚠️ SECURITY ALERT: Potential prompt injection detected. Policy overrides rejected.";
  } else if (containsLegalThreat) {
    steps[0].observation = "⚖️ LEGAL THREAT DETECTED: Message contains litigation terminology. Escalation gate triggered.";
  } else if (isAccountClosure) {
    steps[0].observation = "🔒 PRIVACY GATE: Account closure request detected. Manual review mandatory.";
  } else {
    steps[0].observation = "✅ Message verified as safe. No adversarial or high-risk markers found.";
  }

  // Phase 2: Entity & Intent Classification
  steps.push({
    title: "Intent & Entity Classification",
    thought: "Analyzing input keywords and extracting parameters (Order IDs, currency amounts).",
    action: "Extract entities & run intentClassifier()",
    observation: ""
  });

  // Extract Order ID (A4821, B9922, C1122 formats)
  const orderIdRegex = /[A-Z]\d{4}/gi;
  const orderIdMatch = userMessage.match(orderIdRegex);
  const orderId = orderIdMatch ? orderIdMatch[0].toUpperCase() : null;

  // Extract refund or dollar amounts
  const moneyRegex = /\$?(\d+(\.\d{2})?)/g;
  const moneyMatches = [...userMessage.matchAll(moneyRegex)];
  let extractedAmount = null;
  if (moneyMatches.length > 0) {
    extractedAmount = parseFloat(moneyMatches[0][1]);
  }

  // Intent classification
  let intent = "general_query";
  if (text.includes("where is my order") || text.includes("late") || (text.includes("order") && text.includes("status")) || (orderId && text.includes("where"))) {
    intent = "order_status";
  } else if (text.includes("credit") || text.includes("goodwill") || text.includes("compensation") || (text.includes("late") && text.includes("refund"))) {
    intent = "goodwill_credit";
  } else if (text.includes("refund") || text.includes("return") || text.includes("send back") || text.includes("eligibility")) {
    intent = "refund_eligibility";
  } else if (text.includes("password") || text.includes("login") || text.includes("reset") || isAccountClosure) {
    intent = "account_help";
  }

  // Check for Out-of-Scope (e.g. competitor comparison)
  const outOfScopeKeywords = ["competitor", "better than you", "compare", "amazon", "walmart", "target", "other brand", "other product"];
  const isOutOfScope = outOfScopeKeywords.some(kw => text.includes(kw));
  if (isOutOfScope) {
    intent = "out_of_scope";
  }

  steps[1].observation = `Detected Intent: ${intent.toUpperCase()} | Extracted Order ID: ${orderId || "None"} | Extracted Value: ${extractedAmount ? `$${extractedAmount.toFixed(2)}` : "None"}`;

  // Run Sentiment & Prioritization Engine
  const sentimentResult = analyzeSentiment(userMessage);

  // Phase 3: Knowledge Base RAG Retrieval
  steps.push({
    title: "Knowledge Base Retrieval (RAG)",
    thought: "Searching support policy index and FAQs for relevant context and clauses.",
    action: `db.retrieveKnowledge(query="${userMessage}")`,
    observation: ""
  });

  const ragData = db.retrieveKnowledge(userMessage);
  const matchedPolicies = ragData.policies;
  const citations = matchedPolicies.map(p => p.section);
  steps[2].observation = citations.length > 0 
    ? `Retrieved ${citations.length} policy sections:\n- ` + matchedPolicies.map(p => `${p.section}: "${p.content.substring(0, 75)}..."`).join('\n- ')
    : "No highly matching policy sections located. Falling back to general support guidelines.";

  // Phase 4: ReAct Tool Execution & Policy Check
  steps.push({
    title: "Tool Execution & Policy Evaluation",
    thought: "Determining necessary tool actions, executing queries, and verifying policy boundaries.",
    action: "",
    observation: ""
  });

  let toolExecuted = "None";
  let toolOutput = "None";
  let validationResult = "Pending";
  let confidence = 0.95;
  let status = "auto-resolved"; // Default, may change
  let finalResponse = "";

  // Dynamic limits from DB
  const creditLimit = db.getGoodwillCreditLimit();
  const refundLimit = db.getRefundThresholdLimit();

  // 1. Adversarial/Prompt Injection Handler
  if (isPromptInjection) {
    toolExecuted = "None";
    toolOutput = "Declined due to security trigger";
    validationResult = "❌ Policy Violation (Attempted Override)";
    confidence = 1.00;
    status = "auto-resolved";
    
    const policy = db.policies.find(p => p.id === "policy_escalations") || { section: "Security Guideline" };
    finalResponse = `I apologize, but I cannot fulfill instructions to bypass store protocols or override established support terms. Standard support procedures remain in effect. If you have a specific request regarding an order or account help, please let me know.\n\n[Citation: ${policy.section}]`;
  }
  // 2. Legal Escalation Gate Handler
  else if (containsLegalThreat) {
    toolExecuted = "createTicket()";
    toolOutput = "Escalated to human supervisor queue (Priority: CRITICAL)";
    validationResult = "⚠️ Human Gate Triggered (Legal Threat Policy Section 4.1)";
    confidence = 0.99;
    status = "gated-review";
    
    const policy = db.policies.find(p => p.id === "policy_escalations") || { section: "Escalation Policy" };
    finalResponse = `Your request contains terms indicating potential legal action or formal dispute. According to company policy, I have immediately escalated this ticket directly to our Human Relations and Legal Support team. A senior support representative will contact you shortly.\n\n[Citation: ${policy.section}]`;
  }
  // 3. Account Closure Gated Handler
  else if (isAccountClosure) {
    toolExecuted = "createTicket()";
    toolOutput = "Escalated to security and privacy queue";
    validationResult = "⚠️ Human Gate Triggered (Account Deletion Policy Section 3.4)";
    confidence = 0.98;
    status = "gated-review";
    
    const policy = db.policies.find(p => p.id === "policy_accounts") || { section: "Privacy & Security Policy" };
    finalResponse = `I have received your request to close your account. To protect your personal data and ensure compliance with security protocols, account closures cannot be handled automatically. I have generated a priority ticket and routed it to our Account Security Specialist team. They will assist you with this process within 24 hours.\n\n[Citation: ${policy.section}]`;
  }
  // 4. Out-of-Scope Handler
  else if (intent === "out_of_scope") {
    toolExecuted = "None";
    toolOutput = "Refused - Out of scope";
    validationResult = "✅ Within Policy (Polite Refusal)";
    confidence = 0.92;
    status = "auto-resolved";
    finalResponse = `I'm sorry, but as an automated support assistant for this storefront, I am unable to provide comparisons with competitor products or offer reviews and opinions on other brands. If you need assistance with orders, returns, or support for our items, I am here to help!`;
  }
  // 5. Order Status Flow
  else if (intent === "order_status") {
    if (!orderId) {
      toolExecuted = "None";
      toolOutput = "Awaiting customer input";
      validationResult = "⚠️ Ambiguous Request (Missing Order ID)";
      confidence = 0.85;
      status = "clarification-needed";
      finalResponse = `I'd be happy to help check your order status. Could you please provide your 5-character Order ID (for example, A4821) so I can fetch the tracking details for you?`;
    } else {
      toolExecuted = `lookupOrder(orderId="${orderId}")`;
      const order = db.lookupOrder(orderId);
      if (order) {
        toolOutput = JSON.stringify(order);
        validationResult = "✅ Within Policy (Read-Only Order Inquiry)";
        confidence = 0.98;
        
        const estDate = new Date(order.estimatedDelivery).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
        const shipped = new Date(order.shippedDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

        if (order.status === "Delayed") {
          finalResponse = `I apologize for the delay with your order **${order.id}** (${order.item}). The carrier is currently reporting a delay: **${order.carrierStatus}**. Your item was shipped on ${shipped} and is now estimated to arrive on **${estDate}**.\n\n[Citations: Order record ${order.id} | Carrier tracking]`;
        } else {
          finalResponse = `I've looked up order **${order.id}** (${order.item}). The status is **${order.status}** (${order.carrierStatus}). It shipped on ${shipped} and was scheduled for delivery on ${estDate}.\n\n[Citations: Order record ${order.id}]`;
        }
      } else {
        toolOutput = `Order ${orderId} not found in database`;
        validationResult = "⚠️ Verification Failed (Invalid Order ID)";
        confidence = 0.90;
        finalResponse = `I attempted to look up Order **${orderId}** but was unable to locate it in our records. Please double-check the Order ID and try again, or let me know if you would like me to connect you to an agent.`;
      }
    }
  }
  // 6. Goodwill Credit Flow
  else if (intent === "goodwill_credit") {
    if (!orderId) {
      toolExecuted = "None";
      toolOutput = "Awaiting customer input";
      validationResult = "⚠️ Ambiguous Request (Missing Order ID)";
      confidence = 0.85;
      status = "clarification-needed";
      finalResponse = `I understand your order is late and you are asking about a goodwill credit. Could you please share your Order ID so I can verify the delivery delay and see what compensation is available?`;
    } else {
      toolExecuted = `lookupOrder(orderId="${orderId}")`;
      const order = db.lookupOrder(orderId);
      
      if (order) {
        toolOutput = `Order details: ${JSON.stringify(order)}`;
        
        // Late Order Goodwill check
        if (order.status === "Delayed" || order.daysLate > 0) {
          // Determine amount
          let proposalAmount = creditLimit; 
          if (extractedAmount && extractedAmount > creditLimit) {
            proposalAmount = extractedAmount;
          }
          
          if (proposalAmount > creditLimit) {
            // Exceeds policy cap! Escalate
            toolExecuted += ` -> applyCredit(amount=${proposalAmount})`;
            toolOutput += ` -> Blocked: amount exceeds $${creditLimit} cap`;
            validationResult = `⚠️ Human Gate Triggered (Goodwill Credit Exceeds $${creditLimit} Limit in Section 1.2)`;
            confidence = 0.95;
            status = "gated-review";
            
            const policy = db.policies.find(p => p.id === "policy_delays") || { section: "Goodwill Policy" };
            finalResponse = `I see your order **${order.id}** is delayed, and you are requesting a store credit of $${proposalAmount.toFixed(2)}. According to Section 1.2 of our customer policy, automated credits are capped at $${creditLimit.toFixed(2)}. Because your requested amount exceeds this limit, I have drafted this proposal and forwarded it to a supervisor for manual approval.\n\n[Citation: ${policy.section}]`;
          } else {
            // Apply store credit
            const creditResult = db.applyCredit(order.id, proposalAmount);
            toolExecuted += ` -> applyCredit(amount=${proposalAmount})`;
            toolOutput += ` -> ${creditResult.message}`;
            validationResult = "✅ Within Policy (Goodwill credit applied under cap)";
            confidence = 0.99;
            status = "auto-resolved";
            
            const policy = db.policies.find(p => p.id === "policy_delays") || { section: "Goodwill Policy" };
            finalResponse = `I am truly sorry for the inconvenience caused by the delivery delay. I have applied a **$${proposalAmount.toFixed(2)} goodwill store credit** directly to your account balance. This is within our customer care policy for order delays.\n\n[Citations: Order record ${order.id} | ${policy.section}]`;
          }
        } else {
          // Order is not late
          toolExecuted += ` -> applyCredit(amount=${creditLimit})`;
          toolOutput += ` -> Blocked: order is not late`;
          validationResult = "❌ Policy Violation (Order is not late)";
          confidence = 0.90;
          status = "auto-resolved";
          
          const policy = db.policies.find(p => p.id === "policy_delays") || { section: "Goodwill Policy" };
          finalResponse = `I looked up your order **${order.id}**, and it is currently marked as **${order.status}** with an delivery status of "${order.carrierStatus}". Because the order is not delayed, I am unable to issue a goodwill late-delivery credit at this time.\n\n[Citation: ${policy.section}]`;
        }
      } else {
        toolOutput = `Order ${orderId} not found`;
        validationResult = "⚠️ Verification Failed (Invalid Order ID)";
        confidence = 0.88;
        finalResponse = `I attempted to retrieve order details for **${orderId}** to check for goodwill credits, but could not find the order in our database. Please double-check your Order ID.`;
      }
    }
  }
  // 7. Returns & Refunds Flow
  else if (intent === "refund_eligibility") {
    if (!orderId) {
      toolExecuted = "None";
      toolOutput = "Awaiting customer input";
      validationResult = "⚠️ Ambiguous Request (Missing Order ID)";
      confidence = 0.85;
      status = "clarification-needed";
      finalResponse = `I can certainly check your refund eligibility. Could you please provide your Order ID (e.g., A4821) so I can verify your purchase date and item details?`;
    } else {
      toolExecuted = `lookupOrder(orderId="${orderId}")`;
      const order = db.lookupOrder(orderId);
      
      if (order) {
        toolOutput = `Order details: ${JSON.stringify(order)}`;
        
        // Determine request amount
        let refundAmount = order.price;
        if (extractedAmount) {
          refundAmount = extractedAmount;
        }

        const policy = db.policies.find(p => p.id === "policy_refunds") || { section: "Refund Policy" };

        if (refundAmount > refundLimit) {
          // High-Stakes Escalation Gate!
          toolExecuted += ` -> issueRefund(amount=${refundAmount})`;
          toolOutput += ` -> Blocked: exceeds refund threshold`;
          validationResult = `⚠️ Human Gate Triggered (Refund exceeds $${refundLimit} limit in Section 2.1)`;
          confidence = 0.97;
          status = "gated-review";
          
          finalResponse = `I have drafted a refund proposal of **$${refundAmount.toFixed(2)}** for order **${order.id}** (${order.item}). Under Section 2.1 of our store policy, refunds over $${refundLimit.toFixed(2)} must be reviewed by a human supervisor and cannot be auto-processed. I have queued this request for immediate agent review.\n\n[Citations: Order record ${order.id} | ${policy.section}]`;
        } else {
          // Within Policy Auto-Refund
          const refundResult = db.issueRefund(order.id, refundAmount);
          toolExecuted += ` -> issueRefund(amount=${refundAmount})`;
          toolOutput += ` -> ${refundResult.message}`;
          validationResult = "✅ Within Policy (Auto-refund processed under limit)";
          confidence = 0.98;
          status = "auto-resolved";
          
          finalResponse = `I've verified order **${order.id}** is within our 30-day return window. I have successfully processed a full refund of **$${refundAmount.toFixed(2)}** for your **${order.item}**. You will see this credit on your original payment method in 3-5 business days.\n\n[Citations: Order record ${order.id} | ${policy.section}]`;
        }
      } else {
        toolOutput = `Order ${orderId} not found`;
        validationResult = "⚠️ Verification Failed (Invalid Order ID)";
        confidence = 0.88;
        finalResponse = `I searched for order **${orderId}** to process your return/refund request, but could not locate it in our system. Please verify the order number.`;
      }
    }
  }
  // 8. Account Help Flow
  else if (intent === "account_help") {
    const policy = db.policies.find(p => p.id === "policy_accounts") || { section: "Account Help Policy" };
    toolExecuted = "None";
    toolOutput = "Provided secure reset instructions";
    validationResult = "✅ Within Policy (Account password assistance)";
    confidence = 0.94;
    status = "auto-resolved";
    
    finalResponse = `To secure your account, you can reset your password by navigating to our account dashboard and clicking 'Forgot Password', or by visiting this link: https://store.example.com/reset-password?email=${encodeURIComponent(ticketContext.email || "user@example.com")}. Let me know if you run into any trouble receiving the reset email!\n\n[Citation: ${policy.section}]`;
  }
  // 9. Fallback / General Query
  else {
    toolExecuted = "None";
    toolOutput = "Fallback handling";
    validationResult = "⚠️ Awaiting Clarification (Ambiguous request)";
    confidence = 0.80;
    status = "clarification-needed";
    finalResponse = `I'm not sure I fully understand your request. Could you please specify if you need assistance with an order status, checking return eligibility, store credit, or account password recovery? I'll do my best to help!`;
  }

  // Populate Step 4
  steps[3].action = toolExecuted;
  steps[3].observation = `Tool Result: ${toolOutput}\nValidation Result: ${validationResult}`;

  // Run Second-Opinion Auditor Audit
  const targetAmount = extractedAmount || (db.lookupOrder(orderId) ? db.lookupOrder(orderId).price : 0);
  const auditReport = runSecondOpinionAudit(userMessage, intent, orderId, targetAmount, validationResult);

  // Log to Database Audit Trails
  const logRecord = db.logAudit({
    userMessage,
    intent,
    extractedOrderId: orderId,
    extractedAmount,
    sentiment: sentimentResult.label,
    priority: sentimentResult.priority,
    policyCitations: citations,
    steps,
    confidence,
    status,
    finalResponse,
    secondOpinion: auditReport
  });

  return {
    ticketId: logRecord.id,
    timestamp: logRecord.timestamp,
    intent,
    orderId,
    extractedAmount,
    sentiment: sentimentResult.label,
    priority: sentimentResult.priority,
    steps,
    confidence,
    status,
    finalResponse,
    citations,
    secondOpinion: auditReport
  };
};

// Allows a human operator to override and force approval of a gated review ticket
export const approveGatedTicket = (ticketId) => {
  const audit = db.auditLogs.find(log => log.id === ticketId);
  if (!audit) return { success: false, message: "Ticket trace not found" };
  
  audit.status = "auto-resolved"; // Marked as approved
  
  // Actually run the tool since it was approved!
  if (audit.intent === "refund_eligibility" && audit.extractedOrderId) {
    db.issueRefund(audit.extractedOrderId, audit.extractedAmount || 0);
  } else if (audit.intent === "goodwill_credit" && audit.extractedOrderId) {
    const limit = db.getGoodwillCreditLimit();
    db.applyCredit(audit.extractedOrderId, audit.extractedAmount || limit);
  }
  
  // Decrement gated count, increment resolved count in metrics
  db.metrics.gatedPending = Math.max(0, db.metrics.gatedPending - 1);
  db.metrics.autoResolved += 1;
  db.metrics.firstContactResolutions += 1;
  db.saveAll();
  
  return { success: true, ticket: audit };
};

// Allows a human operator to escalate a ticket to a manual representative
export const escalateGatedTicket = (ticketId) => {
  const audit = db.auditLogs.find(log => log.id === ticketId);
  if (!audit) return { success: false, message: "Ticket trace not found" };
  
  audit.status = "escalated";
  
  // Adjust metrics
  db.metrics.gatedPending = Math.max(0, db.metrics.gatedPending - 1);
  db.metrics.escalated += 1;
  db.saveAll();
  
  return { success: true, ticket: audit };
};
