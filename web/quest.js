/* The questionnaire (1.2), built from the answers in step 1.1. Every item says which law it comes from and why it is asked.
   Parts: decision questions (they switch rules on or off), core requirements, questions for the chosen activities, data,
   systems and vendors, country rules, articles nothing else covers, sector requirements, and intellect&'s own questions.
   State: S.dpq[key]={a,n} answers; S.qcfg={off,t,p,add} intellect&'s changes; S.qbase / S.qbaseC the list last seen.
   Wording is our own. It is a draft: a lawyer confirms it. */
const QYN = [["", "Choose"], ["y", "Yes"], ["n", "No"], ["ns", "Not sure"]];
const QPRI = [["H", "High"], ["M", "Medium"]];

/* ---------- Decision questions ----------
   [id, question, why it matters, flag a "yes" switches on, asked when]. A "no" is not a gap. */
const QDEC = [
  ["kids", "Can anyone under 18 use the services, or does the organisation hold data about children?", "Children's data needs extra safeguards, such as a guardian's consent", "children", (q, F) => !F.children],
  ["sens", "Does it hold any health, biometric, genetic, religious, political or criminal data, including in notes, scans or HR files?", "This data has stricter rules in most countries", "sensitive", (q, F) => !F.sensitive],
  ["face", "Are photos, video or voice used to recognise or verify a person, for example by face matching?", "It turns ordinary images into biometric data", "sensitive", (q, F, h) => h("data", "img", "doc") && !h("data", "bio")],
  ["clin", "Do doctors or other health professionals give advice or care through the service?", "Telehealth licensing and professional confidentiality rules may apply", "wellness", (q, F, h) => !F.wellness && (secsOf(S.profile).includes("HLT") || h("data", "hlt") || h("acts", "clin"))],
  ["meddev", "Does an app or device detect, monitor or advise on a health condition?", "It may be a medical device", "wellness", (q, F, h) => !F.wellness && (secsOf(S.profile).includes("HLT") || h("data", "hlt")) && (h("acts", "app", "iot") || h("sys", "web"))],
  ["abroad", "Can anyone in another country store or see the data, including vendors, group companies and remote support?", "It decides whether the transfer rules apply", "transfers", (q, F) => !F.transfers || q.xb === "ns"],
  ["vend", "Does any outside company store, see or handle the data?", "Each one needs a contract and checks", "processors", (q, F) => !F.processors],
  ["mkt", "Does it send offers, newsletters or other marketing to people?", "Marketing needs its own permission and an easy way to stop", "marketing", (q, F) => !F.marketing],
  ["ai", "Does any tool, including one built into other software, score, rank or make decisions about people?", "Automated decisions need safeguards, and AI rules may apply", "ai", (q, F) => !F.ai],
  ["ecom", "Does it sell to consumers on a website or in an app?", "Online sales rules may apply", "ecom", (q, F, h) => !F.ecom && (h("acts", "app") || h("sys", "web"))],
  ["ids", "Does it copy, scan or photograph official identity documents?", "Some laws restrict these copies", "", (q, F, h) => !!S.profile.juris.SA && !h("data", "doc") && !h("acts", "kyc")],
  ["li", "Does it rely on legitimate interest for any use of personal data?", "It needs a written balancing assessment", "", () => true],
  ["src", "Does it get personal data from anyone other than the person, such as partners, public sources or data sellers?", "People must usually be told, and the source must be lawful", "", () => true],
  ["anon", "Does it use or share data that it treats as anonymous?", "The data must not be linkable back to a person", "", () => true],
  ["joint", "Does it decide together with another organisation why and how data is used?", "Joint responsibility needs a clear arrangement", "", () => true],
  ["reg", "In the last two years, has a regulator contacted the organisation about personal data, or has it had a data breach?", "It decides what to deal with first. Give details in the note", "", () => true],
];
// A "no" to a decision question removes these core questions and articles.
const QGATE = { ids: ["19.0", "19.1", "SA-PDPL|Art. 28", "SA-IR|Art. 31"], li: ["1.2", "SA-IR|Art. 16"], src: ["EU-GDPR|Art. 14", "UK-GDPR|Art. 14", "SA-IR|Art. 15"], anon: ["6.2", "SA-IR|Art. 9"], joint: ["EU-GDPR|Art. 26", "UK-GDPR|Art. 26"] };
const qDecFlags = (q, F) => { const h = (k, ...v) => (q[k] || []).some((x) => v.includes(x)), D = S.dpq || {}, o = {}; QDEC.forEach(([id, , , fl, on]) => { if (fl && on(q, F, h) && (D["s." + id] || {}).a === "y") o[fl] = "an answer in the questionnaire"; }); return o; };

/* ---------- Articles behind each core question: P PDPL, I Implementing Regulation, T Transfer Regulation, G GDPR and UK GDPR ---------- */
const QART = {
  "1.0": { P: "5,6", G: "6" }, "1.1": { P: "5,7", I: "11,12", G: "7" }, "1.2": { P: "6", I: "16", G: "6" }, "1.3": { P: "15-16", I: "20", G: "6" },
  "2.0": { P: "12,13", I: "4", G: "12,13,14" }, "2.1": { P: "12,13", G: "13,14" }, "2.2": { I: "4", G: "12,13" },
  "3.0": { P: "4,21", I: "3,5-8", G: "12,15,16,17,18,20,21" }, "3.1": { I: "3", G: "12" }, "3.2": { I: "3", G: "5" }, "3.3": { P: "4", I: "5-8", G: "15,20" },
  "4.0": { P: "8", I: "17", G: "28,29" }, "4.1": { P: "8", G: "28" }, "4.2": { P: "8", I: "17", G: "28" },
  "5.0": { P: "11", I: "19", G: "5,25" }, "5.1": { P: "10", I: "18", G: "5,6" }, "6.0": { P: "18", G: "5" }, "6.1": { P: "18", I: "5-8", G: "5,17" }, "6.2": { I: "9" }, "7.0": { P: "14,17", I: "22", G: "5,16,19" },
  "8.0": { P: "19", I: "23", G: "32" }, "8.1": { P: "19", I: "23", G: "32" }, "8.2": { G: "24" }, "8.3": { G: "24" }, "8.4": { G: "37-39" }, "8.5": { G: "32" },
  "9.0": { P: "20", I: "24", G: "33" }, "9.1": { P: "20", I: "24", G: "33,34" }, "9.2": { I: "24", G: "33" }, "10.0": { P: "22", I: "25", G: "35" }, "10.1": { P: "22", I: "25", G: "35" }, "10.2": { P: "22", G: "35" },
  "11.0": { I: "11", G: "9" }, "11.1": { P: "23", I: "26", G: "9,32" }, "12.0": { I: "13", G: "8" }, "12.1": { G: "25" }, "13.0": { P: "25,26", I: "29", G: "6" }, "13.1": { P: "25", I: "28,29", G: "21" },
  "14.0": { G: "22,22A-22D" }, "14.1": { I: "25", G: "22,22A-22D" }, "15.0": { P: "29", T: "2", G: "44-46" }, "15.1": { P: "29", T: "3,4", G: "44-46,49" }, "15.2": { T: "7", G: "44-46" }, "15.3": { P: "29" },
  "16.0": { P: "30", I: "32", G: "37-39" }, "16.1": { I: "32", G: "31,37-39" }, "17.0": { P: "31", I: "33", G: "30" }, "18.0": { P: "30", I: "34" }, "19.0": { P: "28", I: "31" }, "19.1": { P: "28", I: "31" },
};
const QSETK = { "SA-PDPL": "P", "SA-IR": "I", "SA-TR": "T", "EU-GDPR": "G", "UK-GDPR": "G" };
const QMED = new Set(["2.2", "3.1", "3.3", "5.1", "6.2", "7.0", "8.2", "8.3", "8.5", "10.2", "16.1", "19.1"]);
const QNEED = { 1: "RoPA with legal bases; consent records", 2: "Privacy notices", 3: "Request procedure and register", 4: "Vendor list and contracts", 5: "Forms and data map", 6: "Retention schedule", 7: "Accuracy procedure", 8: "Security policy; access reviews", 9: "Breach plan; last test", 10: "Impact assessments", 11: "Consent wording; access list", 12: "Age check and guardian consent", 13: "Consent and opt-out records", 14: "List of AI tools and decisions", 15: "Transfer list, clauses and risk assessments", 16: "Appointment letter; reporting line", 17: "RoPA", 18: "Registration certificates", 19: "List of stored copies" };

/* ---------- Questions for what the organisation does ----------
   [id, core question it supports, triggers ("list:value,value"), statement, why it is asked, priority, what to send] */
const QBANK = [
  ["kyc", "1.0", "acts:kyc,bank,lend", "Identity and anti-money-laundering checks collect only what the financial crime rules require, and the data is not reused for other purposes.", "These checks collect a lot of data under a legal duty, which does not cover other uses", "H", "KYC form; list of data collected"],
  ["pay", "8.1", "acts:pay;data:fin", "Full card numbers are masked or replaced by tokens, and security codes are never stored after a payment is approved.", "Card data is a common target, and card schemes set their own security rules", "H", "PCI DSS certificate or self-assessment"],
  ["lend", "14.0", "acts:lend;data:credit", "People can learn the main reasons for a credit decision and ask for a person to review it.", "Credit decisions have a serious effect on people", "H", "Decision letter; review procedure"],
  ["bureau", "1.3", "acts:lend;data:credit", "Credit bureau searches and reports are made only with the permission or legal ground the rules require.", "Credit data usually has its own law", "H", "Consent wording; bureau agreement"],
  ["invest", "5.0", "acts:invest", "Suitability checks ask only for the income, wealth and risk details the rules require, and the answers are not used to sell unrelated products.", "These checks build a full financial picture of a person", "M", "Suitability form"],
  ["insh", "11.0", "acts:ins", "Medical details are requested only when a policy or claim needs them, and with the right permission.", "Insurers often receive more medical data than they need", "H", "Proposal and claim forms"],
  ["clinacc", "11.1", "acts:clin,tele,lab;sys:ehr", "Staff can open only the records of patients they treat or support, and every access is logged and reviewed.", "Looking at records without a reason is a frequent breach in health care", "H", "Access matrix; log review"],
  ["tele", "11.0", "acts:tele", "Patients are told how a remote consultation works and agree before it starts, and it is not recorded without permission.", "Remote care adds video, chat and a platform provider", "H", "Consent wording"],
  ["gen", "11.0", "acts:lab;data:gen", "Genetic samples and results have a separate consent, a set storage period and limits on sharing.", "Genetic data also reveals facts about relatives", "H", "Consent form; storage rules"],
  ["trial", "11.0", "acts:trial", "Research has ethics approval, a separate consent, and coded data wherever names are not needed.", "Research rules apply as well as data protection law", "H", "Ethics approval; consent form"],
  ["fit", "11.0", "acts:fit", "Body measurements, photos and wearable readings are treated as health data and have their own consent.", "Together they can reveal a person's health", "H", "App consent screens"],
  ["stud", "1.3", "acts:teach,lms;subj:stud", "Grades, welfare notes and contact details are shared with parents, schools and authorities under written rules.", "Students and parents have different rights to see records", "M", "Sharing rules"],
  ["proc", "10.1", "acts:exam", "Online proctoring has an impact assessment, and students are offered another way to sit the exam or to challenge a flag.", "It monitors people at home and can wrongly flag them", "H", "Impact assessment"],
  ["traffic", "5.1", "acts:telco", "Call, traffic and location records are used only for service, billing and legal duties, unless the customer agrees.", "Communications data usually has its own confidentiality rules", "H", "Use and access rules"],
  ["pub", "1.0", "acts:pubsvc;legal:gov", "Each public service names the law or mandate that lets it collect the data.", "Public bodies usually rely on a legal power, not on consent", "H", "List of services and legal powers"],
  ["plat", "3.1", "acts:platform", "Users can change who sees their profile, report misuse of their data, and delete their account and content.", "Public content spreads quickly and is hard to recall", "M", "Settings screens"],
  ["ugc", "3.0", "acts:platform", "Posts, photos and messages that users publish are covered: people who appear in them can ask for removal, and the staff who moderate content have rules on access.", "Users also publish data about other people", "M", "Content rules; removal procedure"],
  ["courier", "14.0", "acts:deliver", "Drivers and couriers have a privacy notice that covers location tracking, ratings and automated work allocation, and can ask a person to review a decision.", "They are data subjects too, and platform work rules may apply", "H", "Driver notice; rating and blocking rules"],
  ["ads", "13.0", "acts:ads", "People are not targeted with advertising on the basis of sensitive data or data about children.", "Many laws ban or limit it", "H", "Audience rules"],
  ["deliver", "5.0", "acts:deliver", "Drivers and partners see only the contact details a delivery needs, and only until it is complete.", "Addresses and phone numbers reach many people outside the organisation", "M", "Driver app screens"],
  ["rent", "5.0", "acts:tenancy", "Applicants who do not become buyers or tenants have their financial and identity papers deleted within a set time.", "These files hold a lot of data about people who never became customers", "M", "Retention rule"],
  ["meter", "5.0", "acts:meter", "Detailed meter readings are taken no more often than the service needs, and are not used to study household habits without permission.", "Frequent readings show when people are at home", "M", "Meter data rules"],
  ["iot", "8.1", "acts:iot", "Connected products have unique passwords, security updates and a way to erase data before resale or return.", "Devices leave the organisation's control", "H", "Product security rules"],
  ["shop", "5.0", "acts:shop", "Customers can buy without giving data the order does not need, and are told which fields are optional.", "Checkout forms often ask for too much", "M", "Checkout screens"],
  ["lists", "13.0", "acts:mkt;vend:mkt", "Marketing lists show when and how each person agreed, and bought or shared lists are checked before use.", "The organisation must be able to prove permission", "H", "Consent records"],
  ["loyal", "2.0", "acts:loyal", "Members are told how purchases are analysed and which partners receive their data, before they join.", "Loyalty schemes build detailed profiles", "M", "Scheme terms"],
  ["appperm", "5.0", "acts:app", "The app asks for the camera, contacts, location or photos only when a feature needs them, and works without them where possible.", "App permissions open access to data the service may not need", "M", "List of permissions"],
  ["calls", "2.0", "acts:cc;vend:cc;sys:help", "Callers are told about recording before it starts, and recordings are deleted on a set date.", "Call recordings often capture payment and health details", "M", "Recording message; retention rule"],
  ["cctv", "2.1", "acts:cctv;sys:cam", "Cameras have clear signs, avoid private areas, and footage is deleted after a short set period.", "Cameras record people who have no other contact with the organisation", "M", "Camera list; sign; retention rule"],
  ["profile", "14.0", "acts:prof", "People are told that they are profiled or scored, what it is used for, and how to object.", "Profiling is often invisible to the person", "H", "Notice wording"],
  ["aitool", "14.1", "acts:ai;sys:ai", "Staff have rules on which AI tools they may use, and personal data is not put into tools that reuse it for training.", "AI tools are easy to start using without a contract or a check", "H", "AI use policy; tool list"],
  ["procr", "4.0", "acts:b2b;role:P,B", "Work done for other organisations follows their written instructions, and there is a record of it for each customer.", "A processor has its own duties", "H", "Customer contract; processor record"],
  ["event", "2.1", "acts:event", "Guests are told about photos, badge scans and sharing with sponsors, and can say no.", "Events share data with many parties", "M", "Registration form"],
  ["bio", "11.0", "data:bio", "People who do not want to give a fingerprint or face scan have another way to get in or sign in.", "Consent is not free if there is no alternative", "H", "Alternative process"],
  ["hlth", "13.0", "data:hlt", "Health data is never used for marketing or to build advertising audiences.", "Several laws forbid it, even with consent", "H", "Marketing rules"],
  ["belief", "5.0", "data:rel", "Religion, ethnicity and beliefs are collected only where a law or a clear need requires them.", "These fields often stay in old forms without a reason", "H", "Forms that hold these fields"],
  ["crim", "1.0", "data:crim", "Background and criminal record checks are limited to roles where a law allows or requires them.", "Most laws restrict this data to set cases", "H", "List of roles checked"],
  ["geo", "5.0", "data:loc", "Location is collected at the lowest accuracy that works, and not in the background unless the person chose it.", "Location history shows where a person lives, works and worships", "H", "App settings"],
  ["cookies", "1.1", "data:dev", "Cookies and trackers that are not essential stay off until the visitor agrees.", "Many countries require a choice before tracking", "H", "Cookie tool settings"],
  ["hr", "2.1", "subj:emp;data:emp;sys:hris", "Employees have their own privacy notice, which covers monitoring of devices, email and attendance.", "Staff data is often left out of privacy notices", "M", "Staff privacy notice"],
  ["cand", "6.0", "subj:cand", "Data of unsuccessful candidates is deleted after a set period, unless they agree to stay on file.", "Old applications build up in mailboxes and shared folders", "M", "Recruitment retention rule"],
  ["share", "8.1", "sys:share,mail", "Shared folders and mailboxes that hold personal data have an owner, limited access and a clean-up date.", "Copies outside the main systems are the hardest to find and delete", "M", "Folder owners list"],
  ["paper", "8.1", "sys:paper", "Paper files are locked away, signed in and out, and shredded when the period ends.", "Most laws also cover organised paper files", "M", "Archive procedure"],
  ["dwh", "5.1", "sys:dwh", "Reports and analytics use masked or coded data unless names are needed.", "A data warehouse joins data collected for different purposes", "M", "Masking rules"],
  ["cloud", "15.3", "vend:cloud,saas", "For each cloud service, the country where data and backups are stored is known, set in the contract and checked.", "The default region may be abroad", "H", "List of cloud services and regions"],
  ["payroll", "4.0", "vend:payroll", "Payroll and benefits providers have a contract that covers salary, bank, family and medical data.", "They hold the most complete record of each employee", "H", "Payroll contract"],
  ["devs", "8.1", "vend:dev", "Developers and IT support work with test data, and their access to live data is temporary, approved and logged.", "Support access is often permanent and shared", "H", "Access approvals"],
  ["group", "4.0", "vend:grp", "Sharing with group companies is covered by a written agreement and a stated purpose.", "Companies in a group are separate organisations under most laws", "M", "Group agreement"],
  ["part", "1.3", "vend:part", "Partners that decide for themselves how to use the data have a data sharing agreement, and people are told who they are.", "A processor contract does not fit a partner with its own purposes", "M", "Partner list; agreements"],
  ["large", "10.0", "vol:4,5", "Each large-scale use of personal data was checked for a possible impact assessment and a Data Protection Officer.", "Scale is a trigger for both duties in many laws", "H", "Screening record"],
  ["cii", "8.1", "cii:y", "Personal data in critical systems is covered by the national cybersecurity controls and by the incident reporting route to the cyber authority.", "Critical infrastructure usually reports to two authorities", "H", "Control assessment"],
  ["gov", "15.3", "govd:y;legal:gov", "Government data is classified, and its level decides where it is stored and who may see it.", "Classified government data often must stay in the country", "H", "Classification register"],
];
const QLIST = { acts: () => IN.ACTS, data: () => IN.DATA, subj: () => IN.SUBJ, sys: () => IN.SYS, vend: () => IN.VEND, legal: () => IN.LEGAL, vol: () => IN.VOL };
// Which answers in step 1.1 trigger a question, in words. Empty when none does.
function qTrig(w, q) { const o = []; w.split(";").forEach((p) => { const [k, v] = p.split(":"), vs = v.split(","), cur = k === "role" ? [S.profile.role || "C"] : Array.isArray(q[k]) ? q[k] : [q[k]]; vs.filter((x) => cur.includes(x)).forEach((x) => o.push(k === "cii" ? "critical national infrastructure" : k === "govd" ? "government data" : k === "role" ? "the processor role" : nm(QLIST[k](), x))); }); return [...new Set(o)]; }

/* ---------- Country rules ---------- [field, law area, core question, statement, priority] */
const QCTY = [
  ["breach", 9, "9.1", "A data breach can be reported to the right authority, and to the people affected, in the time that applies in {C}.", "H"], ["rights", 3, "3.0", "Requests from people are answered in the time that applies in {C}.", "M"],
  ["dpo", 16, "16.0", "The officer or contact person needed for {C} is in place.", "H"], ["reg", 18, "18.0", "Registrations, notifications, fees and permits needed in {C} are done and up to date.", "H"],
  ["dpia", 10, "10.0", "Impact assessments are done where the rules of {C} ask for them.", "M"], ["xfer", 15, "15.1", "Data leaves {C} only by a route its rules allow.", "H"], ["local", 15, "15.3", "Data that has to stay in {C} is stored there, backups included.", "H"],
];
const qHas = (f, P) => { const v = String(P[f] || "").trim(); if (!v) return false; if (f === "dpo") return !!P.dpoq; if (f === "reg") return !!P.regq; if (f === "dpia") return /mandator|required|must|filed/i.test(v); return !/^(none|no general|not specified|no transfer restriction|no data protection)/i.test(v); };

/* ---------- Build ---------- m = { c, regs, pdpl, insts } */
// A "no" counts only while its question is asked. When step 1.1 changes, an old answer must not keep an article out.
const decNo = (id) => { if (((S.dpq || {})["s." + id] || {}).a !== "n" || ((S.qcfg || {}).off || {})["s." + id]) return false; const q = asQ(), d = QDEC.find((x) => x[0] === id); return !!d && !!d[4](q, { ...IN.flags(q), ...(locAbroad().length ? { transfers: 1 } : {}) }, (k, ...v) => (q[k] || []).some((x) => v.includes(x))); };
function qBuild(m) {
  const q = asQ(), D = S.dpq || {}, cfg = S.qcfg || {}, F0 = IN.flags(q), hasV = (k, ...v) => (q[k] || []).some((x) => v.includes(x)), out = [], c = m.c; if (!c.J.length) return out;
  const gated = new Set(Object.entries(QGATE).filter(([id]) => decNo(id)).flatMap(([, l]) => l)), area = (n) => (m.pdpl.find((x) => x.a.n === n) || {}).a;
  const add = (x) => out.push({ need: "", laws: [], lk: [], arts: [], link: "", because: "", ...x });
  // 1. Decision questions
  const outF = locAbroad().length ? { transfers: 1 } : {};
  QDEC.forEach(([id, t, why, fl, on]) => { if (on(q, { ...F0, ...outF }, hasV)) add({ k: "s." + id, ref: "D-" + id.toUpperCase(), part: "dec", n: 0, area: "Questions that decide which rules apply", t, why, pri: "H", dec: 1, flag: fl }); });
  // 2. Core questions, with the articles behind them
  const sets = artLaws(c).map((s) => ({ s, on: s.arts.filter((r) => artOn(s, r, c) && !gated.has(artKey(s, r))) })), used = new Set(), cz = {};
  const lawsFor = (k, a) => {
    const o = [], lk = new Set(), A0 = QART[k] || {}; sets.forEach(({ s, on }) => { const w = String(A0[QSETK[s.id]] || "").split(",").filter(Boolean).map((x) => "Art. " + x), l = on.filter((r) => w.includes(r[0])); if (l.length) { l.forEach((r) => used.add(artKey(s, r))); o.push(s.short + " " + l.map((r, i) => (i ? r[0].replace("Art. ", "") : r[0])).join(", ")); lk.add(s.j); } });
    const cl = (cz[a.n] = cz[a.n] || citeLines(a, c, m.regs)); cl.forEach((l) => { const g = EUM.includes(l.j) || l.j === "EU" ? "EU" : l.j; if (["SA", "UK", "EU"].includes(g) && lk.has(g)) return; const first = l.cite.split("; ")[0]; o.push(l.exact ? jn(l.j) + ": " + l.cite : jn(l.j) + ": " + (first.length > 90 ? first.slice(0, 88) + "…" : first)); lk.add(l.j); }); return { laws: o, lk: [...lk] };
  };
  m.pdpl.forEach((x) => x.a.checks.forEach((t, i) => { const k = x.a.n + "." + i; if (gated.has(k)) return; add({ k, ref: x.a.n + "." + (i + 1), part: "core", n: x.a.n, area: x.a.area, t, why: "", because: x.a.cond && x.a.cond !== "SA" ? (c.flags[x.a.cond] ? qFlags()[x.a.cond] || "the RoPA or the scope" : "") : "", pri: QMED.has(k) ? "M" : "H", need: QNEED[x.a.n] || "", ...lawsFor(k, x.a) }); }));
  // 3. What the organisation does
  QBANK.forEach(([id, link, w, t, why, pri, need]) => { const tr = qTrig(w, q); if (!tr.length) return; let n = +link.split(".")[0], a = area(n); if (!a) { link = "5.1"; n = 5; a = area(5); } const l = a && !gated.has(link) ? lawsFor(link, a) : { laws: [], lk: [] }; if (!a) return; add({ k: "x." + id, ref: "P-" + id.toUpperCase(), part: "prof", n, area: a.area, t, why, because: tr.slice(0, 3).join(", "), pri, need, link, ...l }); });
  // 4. Country rules. Member states that only repeat the EU rule share one question.
  QCTY.forEach(([f, n, link, t, pri]) => { const a = area(n); if (!a && f !== "local") return; const done = new Set(); c.J.filter((j) => !jurOff(j, m.regs)).forEach((j) => { const P = JP[j]; if (!P || !qHas(f, P)) return; const eu = EUM.includes(j) && P[f] === (JP.EU || {})[f], g = j === "EU" || eu ? "EU" : j; if (done.has(g)) return; done.add(g);
    const C = g === "EU" && j !== "EU" ? "the EU and EEA" : jn(g); add({ k: "j." + f + "." + g, ref: g + "-" + f.toUpperCase(), part: "cty", n, area: a ? a.area : "Cross-border transfers and localisation", t: t.replace("{C}", C), why: P[f], rule: 1, because: "rules of " + C, pri, link: a ? link : "", laws: [C], lk: [g] }); }); });
  QNAT.forEach(([id, js, n, link, on, t, rule, pri]) => { const l = js.split(" ").filter((j) => c.J.includes(j) && !jurOff(j, m.regs)); if (!l.length || !on(q, c.flags)) return; if (js === "US" && Object.hasOwn(USNOCA, id) && !(m.regs.US || []).some((x) => x.tier === 1 && /CCPA/.test(x.name))) { if (!USNOCA[id]) return; rule = USNOCA[id]; } if (!area(n) && n === 15) { n = 8; link = "8.1"; } const a = area(n), g = js.includes(" ") ? "GCC" : js, C = l.map(jn); add({ k: "n." + g + "." + id, ref: g + "-" + id.toUpperCase(), part: "cty", n, area: a ? a.area : (M.areas.find((z) => z.n === n) || {}).area, t, why: rule, rule: 1, because: "rules of " + C.join(", "), pri, link: a && !gated.has(link) ? link : "", laws: C, lk: l }); });
  // National additions to the GDPR
  c.J.filter((j) => EUM.includes(j) && (JP[j] || {}).note && !jurOff(j, m.regs)).forEach((j) => { const a = area(16); if (a) add({ k: "j.note." + j, ref: j + "-NATIONAL", part: "cty", n: 16, area: a.area, t: `The national rules that ${jn(j)} adds to the GDPR were checked and are followed.`, why: JP[j].note, rule: 1, because: "rules of " + jn(j), pri: "H", laws: [jn(j)], lk: [j, "EU"] }); });
  // 5. Articles that nothing above covers. The EU and UK versions of an article share one question.
  const art = {}; sets.forEach(({ s, on }) => on.forEach((r) => { const ak = artKey(s, r); if (used.has(ak)) return; const g = QSETK[s.id] === "G" ? "G|" + r[0] : ak; if (art[g]) { art[g].arts.push(ak); art[g].laws.push(s.short + " " + r[0]); art[g].lk.push(s.j); return; } const a = area(r[3][0]) || area(8); if (!a) return; art[g] = { k: "a." + g, ref: (QSETK[s.id] === "G" ? "GDPR" : s.id) + " " + r[0], part: "art", n: a.n, area: a.area, t: r[2], why: r[1], because: r[4] ? artWhyShort(r[4], c) : "", pri: QMED.has(a.n + ".0") ? "M" : "H", arts: [ak], laws: [s.short + " " + r[0]], lk: [s.j] }; }));
  Object.values(art).forEach(add);
  // 6. Sector rules and standards in scope
  m.insts.filter((x) => x.on).forEach((x) => { const base = { part: "inst", n: 99, area: x.name, lk: [x.j], because: x.why || "", pri: x.tier === 2 ? "H" : "M", ik: x.key }; if (x.set && x.items) x.items.forEach((i) => add({ ...base, k: "r." + i.k, ref: x.set.id + " " + i.r[0], t: i.r[2], why: i.r[1], need: i.r[5] || "", laws: [x.set.src + ", " + i.r[0]] })); else if (!x.derived && !x.any) add({ ...base, k: "i." + ACC.mark(x.key), ref: "I-" + ACC.mark(x.key).toUpperCase(), t: `The organisation has checked itself against ${x.name}, and meets what applies to it.`, why: "It is in scope in step 1.1", laws: [x.name], need: "Self-assessment or audit report" }); });
  // 7. intellect&'s own questions and changes
  (cfg.add || []).forEach((x) => { const a = area(+x.n); if (!x.t) return; if (x.sc) { add({ k: "c." + x.id, ref: "C-" + x.id.toUpperCase(), part: "own", n: 0, area: "Questions that decide which rules apply", t: x.t, why: "Asked by intellect&", pri: "H", own: 1, dec: 1 }); return; } add({ k: "c." + x.id, ref: "C-" + x.id.toUpperCase(), part: "own", n: a ? a.n : 0.5, area: a ? a.area : "Other questions", t: x.t, why: x.why || "", pri: x.p || "H", own: 1, ...(a ? lawsFor(a.n + ".0", a) : {}) }); });
  // 8. The short current-state questions of step 1.4
  sumBuild(m, add, lawsFor);
  out.forEach((x) => { x.t0 = x.t; if ((cfg.t || {})[x.k]) x.t = cfg.t[x.k]; if ((cfg.p || {})[x.k]) x.pri = cfg.p[x.k]; x.off = !!(cfg.off || {})[x.k]; });
  const R = { dec: 0, sum: 0.5, own: 9 }, idx = new Map(out.map((x, i) => [x, i])); return out.sort((a, b) => a.n - b.n || (a.n === 99 ? 0 : (R[a.part] || 1) - (R[b.part] || 1)) || idx.get(a) - idx.get(b));
}
const artWhyShort = (fl, c) => (fl === "abroad" ? "not established in this territory" : c.flags[fl] ? nm(FLAGS, fl).toLowerCase() : "");
const qAll = () => (X && X.qn) || [];
const dpqItems = () => qAll().filter((x) => !x.off);
const dpqRaw = (k) => ((S.dpq || {})[k] || {}).a || "";
/* A detailed answer counts first. Without one, the short answer of step 1.4 stands in. A short "no" says that something is missing,
   not that everything is, so only the main requirement becomes "no". */
const dpqA = (k) => { const a = dpqRaw(k), s = a ? "" : Object.hasOwn(sumFor, k) ? sumFor[k] : "", v = s && dpqItems().some((x) => x.k === s) ? dpqRaw(s) : ""; return a || (v === "n" && SUMQ.find((q) => "q." + q[0] === s)[2][0] !== k ? "p" : v === "ns" ? "" : v); };
const dpqDone = () => { const l = dpqItems(); return [l.filter((x) => dpqA(x.k)).length, l.length]; };

/* ---------- From answers to ratings ---------- */
const qLinked = (k) => dpqItems().filter((x) => x.link === k && dpqA(x.k)), qBad = (x) => !x.dec && ["n", "p"].includes(dpqA(x.k));
/* The suggestion for a core requirement: its own answer, lowered when a linked question or a user test shows a problem. */
function dpqSug(k) {
  const own = dpqA(k); let s = QST[own] || ""; if (!own && (QGATE.ids.includes(k) && decNo("ids") || QGATE.li.includes(k) && decNo("li") || QGATE.anon.includes(k) && decNo("anon"))) return "NA";
  if (s !== "N" && s !== "NA" && qLinked(k).some(qBad)) s = "P"; const u = utSug(k); return resSug(k, u && s !== "N" ? u : s);
}
const qArtSug = (ak) => { const x = qAll().find((y) => !y.off && y.arts.includes(ak)); return x ? QST[dpqA(x.k)] || "" : ""; };
const qSetSug = (k) => QST[dpqA("r." + k)] || "";
const qNotes = (k) => qLinked(k).map((x) => `<span class="resp">${esc(x.ref)}: ${esc(nm(QA, dpqA(x.k)))}. ${esc(x.t)}${S.dpq[x.k].n ? " " + esc(S.dpq[x.k].n) : ""}</span>`).join("");
// What the questionnaire said, for the gap text of a law area.
const qGapNote = (n, Q) => { const l = Q.filter((x) => !x.off && x.n === n && x.part !== "core" && x.part !== "dec" && ["n", "p"].includes(dpqA(x.k))); return l.length ? ` Questionnaire: ${l.slice(0, 4).map((x) => `${x.ref} ${dpqA(x.k) === "n" ? "not met" : "partly met"} (${x.t.replace(/\.$/, "")})`).join("; ")}${l.length > 4 ? `; and ${l.length - 4} more` : ""}.` : ""; };

/* ---------- What changed after step 1.1 ---------- */
const qBK = () => (isClient() ? "qbaseC" : "qbase");
const qSeen = () => { S[qBK()] = dpqItems().map((x) => x.k); };
function qDiff() { const b = S[qBK()]; if (!Array.isArray(b) || !b.length) return { add: [], gone: 0 }; const s = new Set(b), now = dpqItems(), n = new Set(now.map((x) => x.k)); return { add: now.filter((x) => !s.has(x.k)), gone: b.filter((k) => !n.has(k)).length }; }

/* ---------- Screen ---------- */
const QSHOW = [["", "All questions"], ["open", "Not answered"], ["new", "New since last check"], ["high", "High priority"], ["gap", "Answered no or partly"]];
const qLawOpts = (l) => { const o = new Map(); l.forEach((x) => { if (x.part === "inst") o.set("i:" + x.ik, x.area); else x.lk.forEach((j) => o.set("j:" + j, jn(j))); }); return [["", "All countries and rules"], ...[...o].map(([k, v]) => [k, v.length > 70 ? v.slice(0, 68) + "…" : v])]; };
const qCount = (l, f) => l.filter(f).length;
function qSummary() { const l = dpqItems(); return [["dec", "scoping questions"], ["sum", "short current-state questions"], ["core", "core requirements"], ["prof", "for your activities, data and vendors"], ["cty", "for country rules"], ["art", "for single articles"], ["inst", "for sector rules and standards"], ["own", "added by intellect&"]].map(([p, t]) => [qCount(l, (x) => x.part === p), t]).filter((x) => x[0]); }
function qBar11() { const l = dpqItems(); if (!l.length) return ""; const d = qDiff(); return `<div class="confirm"><div><b>These answers build a questionnaire of ${scopeItems().length + sumItems().length} questions</b><span class="sub">${scopeItems().length} decide which articles apply (step 1.2), and ${sumItems().length} check how things work today (step 1.4).${d.add.length || d.gone ? ` Since you last checked: ${d.add.length} added, ${d.gone} removed.` : ""}</span></div><button class="btn" type="button" data-step="1.2">Open questionnaire</button></div>`; }
function qRow(x, edit, isNew) {
  const v = (S.dpq || {})[x.k] || {}, short = !v.a && sumFor[x.k] && dpqA(x.k), L0 = x.laws, cf = S.qcfg || {};
  if (edit) return `<div class="dq qe ${x.off ? "qoff" : ""}"><div><small class="mono">${esc(x.ref)}</small><textarea rows="2" ${x.own ? `data-qown="${esc(x.k.slice(2))}" data-k="t"` : `data-qt="${esc(x.k)}"`} aria-label="Wording of ${esc(x.ref)}">${esc(x.t)}</textarea>${(cf.t || {})[x.k] ? `<button class="lnk" type="button" data-qtr="${esc(x.k)}">Restore original wording</button>` : ""}</div><select data-qp="${esc(x.k)}" aria-label="Priority of ${esc(x.ref)}">${opts(QPRI, x.pri)}</select><div class="acts">${x.own ? `<button class="btn sm" type="button" data-qrm="${esc(x.k.slice(2))}">Delete</button>` : `<button class="btn sm" type="button" data-qoff="${esc(x.k)}">${x.off ? "Ask again" : "Do not ask"}</button>`}</div></div>`;
  return `<div class="dq"><div><div>${esc(x.t)}${isNew ? ' <span class="tag info">New</span>' : ""}</div><div class="qm"><span class="mono">${esc(x.ref)}</span>${x.pri === "H" && !x.dec ? '<span class="tag">High priority</span>' : ""}${x.rule ? `<span><b>Rule:</b> ${esc(x.why)}</span>` : ""}${L0.length && !x.rule ? `<span title="${esc(L0.join("; "))}">${esc(L0.slice(0, 3).join("; "))}${L0.length > 3 ? ` and ${L0.length - 3} more` : ""}</span>` : ""}</div>${(x.why && !x.rule) || x.because || x.need ? `<div class="qm">${x.why && !x.rule ? `<span>${x.part === "inst" || x.part === "art" ? "Topic" : "Why we ask"}: ${esc(x.why)}.</span>` : ""}${x.because && x.part !== "inst" && !x.rule ? `<span>Asked because of: ${esc(x.because)}.</span>` : ""}${x.need ? `<span>Useful to send: ${esc(x.need)}.</span>` : ""}</div>` : ""}</div><select data-dq="${esc(x.k)}" aria-label="Answer: ${esc(x.t)}">${opts(x.dec ? QYN : QA, v.a)}</select><input type="text" data-dqn="${esc(x.k)}" value="${esc(v.n || "")}" placeholder="${short ? "Short answer: " + esc(nm(QA, short)) : "Note or document name"}" aria-label="Note: ${esc(x.t)}"></div>`;
}
function dpqPanel() {
  const det = (x) => !x.dec && x.part !== "sum" && !x.own, all = qAll().filter(det), live = dpqItems().filter(det), cl = isClient(), edit = ui.qe && !cl, d = qDiff(), nw = new Set(d.add.map((x) => x.k)); if (!all.length) return '<div class="panel"><div class="empty">Choose a country in step 1.1 first. The questionnaire is built from those answers.</div></div>';
  const show = ui.qs || "", lo = qLawOpts(live), law = lo.some((x) => x[0] === ui.ql) ? ui.ql : "", hit = (x) => (!law || (law[0] === "i" ? x.ik === law.slice(2) : x.part !== "inst" && x.lk.includes(law.slice(2)))) && (!show || (show === "open" ? !dpqA(x.k) || dpqA(x.k) === "ns" : show === "new" ? nw.has(x.k) : show === "high" ? x.pri === "H" : qBad(x)));
  const src = (edit ? all : live).filter(hit), G = new Map(); src.forEach((x) => { const g = x.n === 99 ? "i:" + x.ik : String(x.n); if (!G.has(g)) G.set(g, []); G.get(g).push(x); });
  const c = X.c, q = asQ(), chips = [c.J.map(jn).join(", "), c.sector === "ALL" ? "" : secLabel(c), ...["acts", "data", "vend"].map((k) => { const l = (q[k] || []).filter((v) => v !== "none"); return l.length ? `${l.length} ${{ acts: l.length === 1 ? "activity" : "activities", data: l.length === 1 ? "data type" : "data types", vend: l.length === 1 ? "vendor type" : "vendor types" }[k]}` : ""; })].filter(Boolean);
  const off = all.length - live.length;
  return `<div class="panel"><div class="ph2"><div><h3>${live.length} detailed questions</h3><p class="sub">Built from step 1.1: ${esc(chips.join(" · "))}. The list updates when those answers change. <button class="lnk" type="button" data-step="1.1">Change answers</button></p></div>${cl ? "" : `<div class="acts"><button class="btn sm" type="button" id="b-qe" aria-pressed="${!!edit}">${edit ? "Finish customising" : "Customise questions"}</button></div>`}</div>
  ${d.add.length || d.gone ? `<div class="watch"><b>The questionnaire changed.</b> ${d.add.length} added, ${d.gone} no longer needed. Earlier answers are kept. <button class="lnk" type="button" data-qshow="new">Show new questions</button> <button class="lnk" type="button" id="b-qseen">Mark as checked</button></div>` : ""}
  <div class="fields"><div class="f"><label for="q-show">Show</label><select id="q-show" data-qf="qs">${opts(QSHOW, show)}</select></div><div class="f"><label for="q-law">Country or rule</label><select id="q-law" data-qf="ql">${opts(lo.map(([v, l]) => [esc(v), l]), esc(law))}</select></div></div>
  ${edit ? `<div class="hint">Change the wording or the priority, or leave a question out.${off ? ` ${off} left out.` : ""}</div>` : ""}</div>
  <div class="panel">${[...G].map(([g, l], ix) => { const lv = l.filter((x) => !x.off), n = qCount(lv, (x) => dpqA(x.k)), f = l[0]; return `<details class="acc" data-keep="dq-${esc(g)}" ${ix === 0 || (show && G.size < 4) ? "open" : ""}><summary><span class="n">${f.n === 99 ? esc(f.lk[0].slice(0, 4)) : f.n === 0 ? "?" : f.n === 0.5 ? "+" : f.n}</span><span class="t"><b>${esc(f.area)}</b><span>${n} of ${lv.length} answered</span></span><span class="r">${lv.length && n === lv.length ? '<span class="tag ok">Done</span>' : ""}</span></summary><div class="accb">${f.n === 99 && f.because ? `<p class="sub">In scope because: ${esc(f.because)}</p>` : ""}${l.map((x) => qRow(x, edit, nw.has(x.k))).join("")}</div></details>`; }).join("") || '<div class="empty">No questions match these filters.</div>'}</div>`;
}

/* ---------- Workbook ---------- */
const QHEAD = ["Ref", "Topic", "Question", "Answer (choose from the list)", "Note or document", "Priority", "Law and article", "Why we ask", "Asked because of", "Useful to send"];
const qLine = (x) => { const v = (S.dpq || {})[x.k] || {}; return [x.ref, x.area, x.t, v.a ? nm(QA, v.a) : "", v.n || "", nm(QPRI, x.pri), x.laws.join("; "), x.rule ? "Rule: " + x.why : x.why, x.because, x.need]; };
const dpqSheet = () => ["Questionnaire", QHEAD, dpqItems().map(qLine)];
function qArtSheet() { const l = dpqItems(), rows = []; pjArts().forEach((s) => s.arts.forEach((r) => { const ak = artKey(s, r), on = artOn(s, r, X.c), ref = on ? l.filter((x) => s.cite ? x.part !== "dec" && r[3].includes(x.n) && (x.part === "sum" || x.part === "core") : x.arts.includes(ak) || (x.part === "sum" && x.cov.some((k) => String((QART[k] || {})[QSETK[s.id]] || "").split(",").includes(r[0].replace("Art. ", "")))) || (x.part === "core" && String((QART[x.k] || {})[QSETK[s.id]] || "").split(",").includes(r[0].replace("Art. ", "")))).map((x) => x.ref) : []; rows.push([s.name, r[0], r[1], r[2], on ? "Yes" : "No", on ? (r[4] ? artWhyShort(r[4], X.c) : "Applies to every organisation under this law") : "Nothing in the answers shows it", ref.join(", ")]); })); otherLaws().forEach((j) => X.pdpl.forEach((x) => { const z = citeLines(x.a, X.c, X.regs).filter((y) => y.j === j); z.forEach((y) => rows.push([jn(j), y.cite, x.a.area, y.head || "", "Yes", x.a.cond ? "Switched on in step 1.1" : "Applies to every organisation under this law", l.filter((w) => w.n === x.a.n && w.lk.includes(j)).map((w) => w.ref).join(", ")])); })); return ["Laws and articles", ["Law or country", "Article", "Topic", "What it requires", "Applies?", "Reason", "Questions"], rows]; }
const qRegSheet = () => ["Regulations", ["Regulation", "Country", "Type", "Applies?", "Reason", "Official source"], Object.values(X.regs).flat().filter((x) => x.tier !== 4).map((x) => [x.name, jn(x.j), { 1: "Data protection law", 2: "Sector rule", 3: "Standard or guidance", 5: "Set aside" }[x.tier], { apply: "Yes", ref: "For reference", na: "No" }[rdNow(x)], [x.why, ...whyMore(x)].filter(Boolean).join(" "), x.url || ""])];
function qDataSheet() { const q = asQ(), cite = (n) => { const a = (X.pdpl.find((x) => x.a.n === n) || {}).a; return a ? citeLines(a, X.c, X.regs).filter((l) => l.exact).map((l) => jn(l.j) + ": " + l.cite) : []; }; return ["Data types", ["Data", "Stricter rules?", "Main rules", "Where it is stored", "How long it is kept", "Who receives it"], (q.data || []).map((d) => { const s = IN.SENS.includes(d); return [nm(IN.DATA, d), s ? "Yes" : d === "doc" && X.c.J.includes("SA") ? "Copies are restricted" : d === "img" ? "Yes, if used to recognise a person or if it shows health" : "Usually no", cite(s ? 11 : d === "doc" && X.c.J.includes("SA") ? 19 : 1).join("; "), "", "", ""]; })]; }
const qBook = () => [dpqSheet(), qArtSheet(), qRegSheet(), ...((asQ().data || []).length ? [qDataSheet()] : [])];
function parseDpq(wb) {
  const L0 = new Map(dpqItems().map((x) => [x.ref.toLowerCase(), x])), out = []; out.old = 0;
  wb.SheetNames.forEach((n) => { const a = window.XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: "" }), h = (a[0] || []).map((x) => String(x).toLowerCase()); if (h[0] !== "ref" || !(h.includes("statement") || h.includes("question")) || !/^answer/.test(h[3] || "")) return;
    a.slice(1).forEach((r) => { const v = qaNorm(r[3]), note = String(r[4] || "").trim(); if (!v && !note) return; const it = L0.get(String(r[0]).trim().toLowerCase()); if (!it) { if (String(r[0]).trim()) out.old++; return; } out.push({ k: it.k, a: it.dec ? { p: "y", na: "n" }[v] || v : v, n: note }); }); }); return out;
}

/* ---------- Events ---------- */
function wireQuest() {
  const cfg = () => { const c = (S.qcfg = S.qcfg || {}); ["off", "t", "p"].forEach((k) => (c[k] = c[k] || {})); c.add = c.add || []; return c; };
  document.addEventListener("click", (e) => { const t = e.target; let b;
    if (t.id === "b-qseen") { qSeen(); if (ui.qs === "new") ui.qs = ""; changed(); return; }
    if ((b = t.closest("[data-qshow]"))) { ui.qs = b.dataset.qshow; render(); return; }
    if (isClient()) return;
    if (t.id === "b-qe") { ui.qe = !ui.qe; render(); return; }
    if (t.id === "b-qadd") { cfg().add.push({ id: uid(), n: 0, t: "", draft: 1, ...(ui.step === "1.2" ? { sc: 1 } : {}) }); changed(); return; }
    if ((b = t.closest("[data-qownok]"))) { const x = cfg().add.find((y) => y.id === b.dataset.qownok), v = (x.d || "").trim(); if (!v) { toast("Write the question first"); return; } x.t = v.slice(0, 1000); delete x.d; delete x.draft; toast("Question added"); changed(); return; }
    if ((b = t.closest("[data-qrm]"))) { const c = cfg(); c.add = c.add.filter((y) => y.id !== b.dataset.qrm); changed(); return; }
    if ((b = t.closest("[data-qoff]"))) { const o = cfg().off, k = b.dataset.qoff; if (o[k]) delete o[k]; else o[k] = 1; changed(); return; }
    if ((b = t.closest("[data-qtr]"))) { delete cfg().t[b.dataset.qtr]; changed(); return; }
  });
  document.addEventListener("change", (e) => { const t = e.target, d = t.dataset; if (d.qf) { ui[d.qf] = t.value; render(); return; } if (isClient()) return;
    if (d.qp) { const own = d.qp.startsWith("c.") && cfg().add.find((y) => "c." + y.id === d.qp); if (own) own.p = t.value; else cfg().p[d.qp] = t.value; changed(); return; }
    if (d.qt) { const x = qAll().find((y) => y.k === d.qt), v = t.value.trim(), c = cfg(); if (!v || (x && v === x.t0)) delete c.t[d.qt]; else c.t[d.qt] = v.slice(0, 1000); changed(); return; }
    if (d.qown) { const x = cfg().add.find((y) => y.id === d.qown); if (!x) return; if (d.k === "n") { x.n = +t.value; soft(); } else if (x.draft) { x.d = t.value; soft(); } else if (t.value.trim()) { x.t = t.value.trim().slice(0, 1000); changed(); } }
  });
  document.addEventListener("input", (e) => { const d = e.target.dataset; if (d.qown && d.k === "t" && !isClient()) { const x = cfg().add.find((y) => y.id === d.qown); if (x && x.draft) { x.d = e.target.value; soft(); } } });
}
