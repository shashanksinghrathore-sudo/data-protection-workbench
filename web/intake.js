/* Assessment content: the organisation questions, the sample RoPA library, the clause checks for existing documents
   and the reference samples. Wording is our own. Nothing here is taken from a client file. */
globalThis.DPW_IN = (() => {
  const LEGAL = [["pvt", "Private company"], ["list", "Listed company"], ["gov", "Government entity or authority"], ["soe", "Government-owned company"], ["npo", "Non-profit organisation"], ["br", "Branch of a foreign company"], ["fz", "Free-zone company"]];
  /* [id, label, sectors ("" = offered to all)] */
  const ACTS = [
    ["pay", "Payments, cards or wallets", "FIN RET"], ["lend", "Lending or credit scoring", "FIN"], ["bank", "Accounts and deposits", "FIN"], ["ins", "Insurance underwriting or claims", "FIN"], ["invest", "Investment or wealth services", "FIN"], ["kyc", "Customer identity checks (KYC, AML)", "FIN TEL REA"],
    ["clin", "Patient care and medical records", "HLT"], ["tele", "Telehealth or remote consultations", "HLT"], ["lab", "Laboratory, imaging or genetic tests", "HLT"], ["trial", "Clinical trials or health research", "HLT"],
    ["teach", "Teaching, courses and student records", "EDU"], ["exam", "Online exams or proctoring", "EDU"], ["lms", "Learning platform or app", "EDU"],
    ["telco", "Telecom or internet subscriptions", "TEL"], ["pubsvc", "Public services to citizens", "PUB JUS"], ["platform", "Online platform, content or community", "MED"], ["ads", "Advertising or audience targeting", "MED RET"], ["deliver", "Delivery, rides or logistics", "TRN RET"],
    ["tenancy", "Property sales, leasing or management", "REA"], ["meter", "Smart meters or utility accounts", "ENR"], ["iot", "Connected products or devices", "MFG HLT"],
    ["shop", "Online sales to consumers", ""], ["mkt", "Marketing by email, SMS or phone", ""], ["loyal", "Loyalty or rewards programme", ""], ["app", "Mobile app or customer portal", ""], ["cc", "Call centre or customer support", ""], ["cctv", "CCTV or building access control", ""], ["prof", "Profiling, scoring or analytics on people", ""], ["ai", "AI tools or automated decisions", ""], ["b2b", "Processing data for other organisations", ""], ["event", "Events and visitors", ""], ["fit", "Fitness, wellness or body measurements", "HLT MFG MED"],
  ];
  const SUBJ = [["cust", "Customers or members"], ["pros", "Prospects and website visitors"], ["emp", "Employees"], ["cand", "Job candidates"], ["contr", "Contractors"], ["biz", "Business contacts"], ["pat", "Patients"], ["stud", "Students and parents"], ["kids", "Children under 18"], ["vis", "Visitors"], ["cit", "Citizens or beneficiaries"]];
  const DATA = [["id", "Identity and contact details"], ["doc", "Official identity documents"], ["fin", "Financial or payment data"], ["credit", "Credit data"], ["emp", "Employment records"], ["edu", "Education records"], ["loc", "Location data"], ["dev", "Device, cookie or usage data"], ["img", "Photos, video or call recordings"], ["hlt", "Health data"], ["bio", "Biometric data"], ["gen", "Genetic data"], ["rel", "Religion, ethnicity, beliefs or political views"], ["crim", "Criminal or security records"]];
  const SENS = ["hlt", "bio", "gen", "rel", "crim"];
  const SYS = [["core", "Core business platform"], ["crm", "Customer relationship system (CRM)"], ["erp", "Finance or ERP system"], ["hris", "HR system"], ["web", "Website or mobile app"], ["mail", "Email and collaboration suite"], ["dwh", "Data warehouse or analytics"], ["mktg", "Marketing platform"], ["help", "Helpdesk or call centre system"], ["kyc", "Identity verification system"], ["ehr", "Electronic health record"], ["lms", "Learning management system"], ["cam", "CCTV or access control"], ["ai", "AI tools"], ["share", "Shared drives and spreadsheets"], ["paper", "Paper files"]];
  const VEND = [["none", "No outside vendor handles personal data"], ["cloud", "Cloud hosting"], ["saas", "Software as a service"], ["pay", "Payment processor"], ["kyc", "Identity or screening provider"], ["mkt", "Marketing agency"], ["cc", "Call centre"], ["payroll", "Payroll or benefits provider"], ["dev", "Developers or IT support"], ["prof", "Lawyers, auditors or consultants"], ["grp", "Companies in the same group"], ["part", "Business partners"]];
  const VOL = [["", "Choose"], ["1", "Fewer than 1,000 people"], ["2", "1,000 to 10,000"], ["3", "10,000 to 100,000"], ["4", "100,000 to 1 million"], ["5", "More than 1 million"]];
  const YNN = [["", "Choose"], ["y", "Yes"], ["n", "No"], ["ns", "Not sure"]];
  /* What the answers switch on. The value is the reason shown next to the law it brings in. */
  function flags(q) {
    q = q || {}; const has = (k, ...v) => (q[k] || []).some((x) => v.includes(x)), F = {};
    if (has("data", ...SENS) || has("subj", "pat") || has("acts", "clin", "tele", "lab", "trial")) F.sensitive = "data types or activities";
    if (has("subj", "kids")) F.children = "children among the people";
    if (q.xb === "y") F.transfers = "data stored or seen abroad";
    if ((q.vend || []).some((v) => v !== "none")) F.processors = "outside vendors";
    if (has("acts", "mkt", "ads", "loyal")) F.marketing = "marketing activities";
    if (has("acts", "ai", "prof", "exam") || has("sys", "ai")) F.ai = "AI, profiling or scoring";
    if (has("acts", "fit", "tele")) F.wellness = "health or wellness product";
    if (has("acts", "shop")) F.ecom = "online sales";
    return F;
  }

  /* ---------- Sample RoPA library ----------
     [department, activity, purpose, legal basis, data, people, source, system, recipients, screening letters, when]
     Screening: S sensitive, A automated or AI, M monitoring, L linked datasets, K children. When: s: sector, a: activity. */
  const RL = [
    ["Business operations", "Customer leads and enquiries", "Answer enquiries and prepare offers", "Legitimate interest", "Name, contact details, employer, enquiry", "Prospects, business contacts", "The person; website form; events", "CRM", "CRM provider", "", ""],
    ["Business operations", "Customer onboarding", "Open an account and set up the service", "Performance of an agreement", "Name, contact details, identification details", "Customers", "The person", "Core platform; CRM", "Hosting provider", "", ""],
    ["Business operations", "Contract and order administration", "Perform the agreement with the customer", "Performance of an agreement", "Name, contact details, orders, signatures", "Customers, business contacts", "The person; employer", "Core platform; ERP", "None recorded yet", "", ""],
    ["Business operations", "Customer identity checks (KYC)", "Confirm identity before giving access to the service", "Legal obligation", "Name, ID number, copy of ID, photo, date of birth", "Customers, beneficial owners", "The person; identity registers", "Identity verification system", "Identity verification provider", "L", "a:kyc,bank,pay,lend,ins,invest"],
    ["Business operations", "Payment and card transactions", "Carry out payments the customer orders", "Performance of an agreement", "Name, account or card number, amounts, merchants", "Customers", "The person; payment networks", "Core platform; payment gateway", "Payment processor; card network; banks", "", "a:pay,bank"],
    ["Business operations", "Card issuing and delivery", "Produce and deliver cards", "Performance of an agreement", "Name, address, card number", "Customers", "Customer onboarding", "Card management system", "Card manufacturer; courier", "", "a:pay"],
    ["Business operations", "Loan applications and credit decisions", "Decide whether to lend, and on what terms", "Performance of an agreement", "Income, employment, credit history, bank statements", "Applicants, guarantors", "The person; credit bureau", "Lending platform", "Credit bureau", "AL", "a:lend"],
    ["Business operations", "Collections", "Recover amounts that are due", "Legitimate interest", "Contact details, balance, payment history", "Borrowers, guarantors", "Lending platform", "Collections system", "Collection agency; courts", "", "a:lend"],
    ["Business operations", "Insurance quotes and underwriting", "Assess the risk and set the premium", "Performance of an agreement", "Identity, risk details, health declarations", "Applicants, insured persons", "The person; broker", "Policy system", "Reinsurers; brokers", "SAL", "a:ins"],
    ["Business operations", "Insurance claims", "Assess and pay claims", "Performance of an agreement", "Policy, incident, medical reports, bank account", "Insured persons, claimants, witnesses", "The person; providers; assessors", "Claims system", "Loss adjusters; hospitals; reinsurers", "S", "a:ins"],
    ["Business operations", "Investment suitability checks", "Confirm that products suit the customer", "Legal obligation", "Income, assets, objectives, risk answers", "Investors", "The person", "Investment platform", "Custodian; brokers", "", "a:invest"],
    ["Business operations", "Patient registration", "Identify the patient and plan the visit", "Performance of an agreement", "Name, ID number, contact details, insurance", "Patients, relatives", "The person; insurer", "Electronic health record", "Insurer", "S", "a:clin,tele"],
    ["Business operations", "Medical records and treatment", "Give care and keep the medical record", "Legal obligation", "Medical history, diagnoses, prescriptions, test results", "Patients", "The person; clinicians; laboratories", "Electronic health record", "Referring clinicians; health authority", "S", "a:clin,tele"],
    ["Business operations", "Remote consultations", "Give care by video or chat", "Explicit consent", "Video, messages, symptoms, prescriptions", "Patients", "The person", "Telehealth platform", "Platform provider; pharmacy", "S", "a:tele"],
    ["Business operations", "Laboratory and imaging tests", "Carry out and report tests", "Legal obligation", "Samples, results, images", "Patients", "The person; referring clinician", "Laboratory system", "External laboratories", "S", "a:lab"],
    ["Business operations", "Medical insurance claims", "Get payment for care from the insurer", "Performance of an agreement", "Treatment codes, costs, policy number", "Patients", "Electronic health record", "Billing system", "Insurers; claims platform", "S", "a:clin,tele,lab"],
    ["Business operations", "Clinical trials and research", "Run approved research", "Explicit consent", "Health data, trial results, demographic details", "Trial participants", "The person; clinicians", "Trial management system", "Sponsor; ethics committee; regulator", "S", "a:trial"],
    ["Business operations", "Student admission and enrolment", "Decide on admission and register students", "Performance of an agreement", "Name, date of birth, grades, parents' contact details", "Students, parents", "The person; previous school", "Student information system", "Education authority", "K", "a:teach,lms"],
    ["Business operations", "Teaching and assessment records", "Teach, grade and report progress", "Performance of an agreement", "Attendance, work, grades, teacher comments", "Students", "Teachers; learning platform", "Learning management system", "Learning platform provider", "K", "a:teach,lms"],
    ["Business operations", "Online exam proctoring", "Prevent cheating in online exams", "Legitimate interest", "Webcam video, screen activity, ID check", "Students", "The person's device", "Proctoring tool", "Proctoring provider", "KAM", "a:exam"],
    ["Business operations", "Student welfare and special needs", "Support students who need help", "Explicit consent", "Health, learning needs, counsellor notes", "Students, parents", "The person; parents; counsellors", "Student information system", "Support services", "SK", "a:teach"],
    ["Business operations", "Subscriptions and usage records", "Provide and bill the service", "Performance of an agreement", "Name, ID number, line or account, usage records", "Subscribers", "The person; network systems", "Billing system", "Roaming and interconnect partners", "M", "a:telco,meter"],
    ["Business operations", "Public service applications", "Decide on applications and give the service", "Public interest", "Identity, eligibility details, supporting documents", "Citizens, residents", "The person; government registers", "Service portal", "Other authorities", "L", "a:pubsvc"],
    ["Business operations", "Online orders and delivery", "Sell and deliver goods", "Performance of an agreement", "Name, address, phone, order, payment status", "Consumers", "The person", "Online store", "Courier; payment processor", "", "a:shop,deliver"],
    ["Business operations", "Drivers and live location", "Assign trips and track deliveries", "Performance of an agreement", "Location, trips, ratings, vehicle details", "Drivers, riders", "Mobile app", "Dispatch platform", "Mapping provider; insurers", "M", "a:deliver"],
    ["Business operations", "Tenancy and property management", "Manage leases, rent and repairs", "Performance of an agreement", "Name, ID number, income, lease, payments", "Tenants, owners", "The person; agents", "Property system", "Agents; maintenance contractors", "", "a:tenancy"],
    ["Business operations", "Processing for client organisations", "Provide the contracted service on the client's instructions", "Performance of an agreement", "[please specify by client]", "The client's customers or staff", "Client organisations", "Service platform", "Sub-processors", "", "a:b2b"],
    ["Product", "User accounts and sign-in", "Create and secure user accounts", "Performance of an agreement", "Name, email, phone, password hash, device", "Users", "The person", "Website or app; identity service", "Hosting provider; SMS provider", "", "a:app,lms,platform,shop"],
    ["Product", "Product usage analytics", "Understand use and improve the product", "Legitimate interest", "Usage events, device, approximate location", "Users", "Website or app", "Analytics tool", "Analytics provider", "M", "a:app,platform,lms,shop,prof"],
    ["Product", "Profiling, scoring or recommendations", "Predict interests or risk, or personalise the service", "Legitimate interest", "Behaviour, transactions, scores", "Customers, users", "Product data", "Data warehouse; model", "Cloud provider", "AL", "a:prof,ai,ads"],
    ["Product", "AI assistant or automated decisions", "Answer questions or support decisions", "Legitimate interest", "Messages, account details, outputs", "Customers, users", "The person", "AI service", "AI provider", "A", "a:ai"],
    ["Product", "User content and community", "Publish and moderate user content", "Performance of an agreement", "Profile, posts, messages, reports", "Users", "The person", "Platform", "Moderation provider", "", "a:platform"],
    ["Product", "Device and sensor data", "Run the connected product", "Performance of an agreement", "Device ID, sensor readings, location", "Device users", "The device", "Device cloud", "Cloud provider; maker", "M", "a:iot,meter"],
    ["Product", "Body measurements and activity data", "Show progress and suggest exercises", "Explicit consent", "Weight, heart rate, movement, goals", "Members", "The person; device", "App; device cloud", "Device maker; cloud provider", "SM", "a:fit"],
    ["Customer care", "Support requests and complaints", "Resolve requests and complaints", "Performance of an agreement", "Name, contact details, request, messages", "Customers", "The person", "Helpdesk", "Helpdesk provider", "", ""],
    ["Customer care", "Call recording", "Check quality and keep proof of instructions", "Legitimate interest", "Voice recording, phone number", "Callers, agents", "Telephone system", "Call centre system", "Call centre provider", "M", "a:cc"],
    ["Customer care", "Satisfaction surveys", "Measure and improve service", "Legitimate interest", "Contact details, answers", "Customers", "The person", "Survey tool", "Survey provider", "", ""],
    ["Marketing", "Email, SMS and phone campaigns", "Promote products and services", "Consent", "Name, contact details, preferences, consent record", "Customers, prospects", "The person", "Marketing platform", "Marketing platform provider", "", "a:mkt,loyal,ads,shop"],
    ["Marketing", "Website cookies and online advertising", "Measure visits and show relevant adverts", "Consent", "Cookie ID, pages visited, device", "Website visitors", "Website or app", "Tag manager; advertising tools", "Advertising networks", "M", "a:mkt,ads,shop,app,platform"],
    ["Marketing", "Loyalty programme", "Reward customers and tailor offers", "Performance of an agreement", "Member number, purchases, points", "Members", "The person; purchases", "Loyalty platform", "Programme partners", "L", "a:loyal"],
    ["Marketing", "Events and registrations", "Run events and follow up", "Legitimate interest", "Name, employer, contact details, photos", "Attendees", "The person", "Event tool", "Event organisers", "", "a:event,mkt"],
    ["Sales", "Account management", "Manage the relationship with business customers", "Legitimate interest", "Name, role, contact details, meeting notes", "Business contacts", "The person; employer", "CRM", "CRM provider", "", ""],
    ["Cybersecurity", "Security monitoring and logs", "Detect and investigate security events", "Legitimate interest", "User ID, IP address, device, activity logs", "Staff, users", "Systems", "Security monitoring tool", "Security provider", "M", ""],
    ["Cybersecurity", "Incident and breach response", "Contain, investigate and report incidents", "Legal obligation", "Data involved in the incident, logs, contact details", "People affected, staff", "Systems; reports", "Incident register", "Forensic provider; regulators", "", ""],
    ["Cybersecurity", "Access and privileged account management", "Give the right access and review it", "Legitimate interest", "User ID, role, access history", "Staff, contractors", "HR system; managers", "Identity management system", "Software provider", "", ""],
    ["IT", "User support and device management", "Support staff and protect devices", "Legitimate interest", "Name, device, tickets", "Staff", "The person; devices", "Service desk; device management", "IT support provider", "", ""],
    ["IT", "Data warehouse and reporting", "Combine data for reports and analysis", "Legitimate interest", "Customer, transaction and usage data", "Customers, users", "Business systems", "Data warehouse", "Cloud provider", "L", "a:prof,pay,bank,ins,telco,shop"],
    ["IT", "Backups and recovery", "Restore systems and data after a failure", "Legitimate interest", "All data held in the systems", "Everyone in the systems", "Business systems", "Backup service", "Cloud or backup provider", "", ""],
    ["Finance", "Invoicing and receivables", "Bill customers and record payments", "Legal obligation", "Name, contact details, invoices, payments", "Customers, business contacts", "Core platform; contracts", "ERP", "Banks; tax authority", "", ""],
    ["Finance", "Supplier payments", "Pay suppliers and freelancers", "Performance of an agreement", "Name, bank account, tax number, invoices", "Suppliers, freelancers", "The person", "ERP", "Banks", "", ""],
    ["Finance", "Staff expenses", "Check and repay expenses", "Performance of an agreement", "Name, receipts, bank account", "Staff", "The person", "Expense tool; ERP", "Expense tool provider", "", ""],
    ["Finance", "Accounting, tax and external audit", "Keep the accounts and meet tax and audit duties", "Legal obligation", "Names in invoices, payroll and ledgers", "Staff, customers, suppliers", "ERP; HR system", "ERP", "External auditor; tax authority", "", ""],
    ["Compliance", "Customer due diligence review", "Check high-risk customers and owners", "Legal obligation", "Identity, ownership, source of funds", "Customers, beneficial owners", "Onboarding; public sources", "Compliance system", "Regulator; screening provider", "L", "s:FIN"],
    ["Compliance", "Sanctions and watch-list screening", "Check names against lists", "Legal obligation", "Name, date of birth, nationality, matches", "Customers, suppliers, staff", "Onboarding; list providers", "Screening tool", "Screening provider; authorities", "AL", "s:FIN a:kyc,bank,pay,lend,ins,invest"],
    ["Compliance", "Transaction monitoring and suspicious reports", "Detect and report suspicious activity", "Legal obligation", "Transactions, alerts, case notes", "Customers", "Core platform", "Monitoring system", "Financial intelligence unit", "AML", "a:pay,bank,lend,invest"],
    ["Compliance", "Compliance training records", "Prove that staff were trained", "Legal obligation", "Name, course, result", "Staff", "Learning tool", "Learning tool", "Training provider", "", ""],
    ["Compliance", "Regulator correspondence", "Answer requests from regulators", "Legal obligation", "Data requested by the regulator", "Customers, staff", "Business systems", "Document management", "Regulators", "", ""],
    ["Risk", "Fraud detection and cases", "Prevent and investigate fraud", "Legitimate interest", "Transactions, device, location, case notes", "Customers", "Core platform; devices", "Fraud system", "Fraud prevention provider; police", "AML", "a:pay,bank,lend,ins,shop"],
    ["Risk", "Operational risk and incident register", "Record and reduce operational risks", "Legitimate interest", "Names of risk owners and people involved", "Staff", "Departments", "Risk register", "None recorded yet", "", ""],
    ["Risk", "Supplier due diligence", "Check suppliers before and during the contract", "Legitimate interest", "Names and contact details, certificates", "Supplier contacts", "Suppliers", "Supplier register", "Screening provider", "", ""],
    ["Risk", "Business continuity contacts", "Reach staff in an emergency", "Legitimate interest", "Name, personal phone, emergency contact", "Staff, relatives", "The person; HR system", "Continuity plan", "Emergency notification provider", "", ""],
    ["Legal", "Contract management", "Prepare, sign and store contracts", "Performance of an agreement", "Names, roles, signatures, contact details", "Signatories, business contacts", "Parties", "Contract repository", "E-signature provider", "", ""],
    ["Legal", "Disputes and claims", "Make or defend legal claims", "Legitimate interest", "Case files, correspondence, evidence", "Parties, witnesses, staff", "Parties; departments", "Case files", "External lawyers; courts", "", ""],
    ["Legal", "Rights requests and privacy complaints", "Answer requests about personal data", "Legal obligation", "Name, contact details, proof of identity, request", "Anyone who makes a request", "The person", "Request register", "Regulator, if there is a complaint", "", ""],
    ["Legal", "Corporate governance and shareholder records", "Keep statutory records", "Legal obligation", "Names, ID numbers, holdings, votes", "Directors, shareholders", "The person", "Board portal", "Company registrar", "", ""],
    ["Internal audit", "Audit fieldwork and working papers", "Test controls and report findings", "Legitimate interest", "Samples of customer and staff records", "Customers, staff", "Departments", "Audit tool", "External auditor", "", ""],
    ["Internal audit", "Whistleblowing reports", "Receive and investigate reports", "Legal obligation", "Report, names of people involved, evidence", "Reporters, people named", "The reporter", "Reporting channel", "Reporting channel provider; authorities", "", ""],
    ["Internal audit", "Internal investigations", "Establish facts about suspected misconduct", "Legitimate interest", "Emails, logs, interviews", "Staff", "Systems; interviews", "Case files", "External investigators", "M", ""],
    ["CEO office", "Board and executive support", "Organise meetings, travel and decisions", "Legitimate interest", "Names, contact details, travel details", "Directors, executives", "The person", "Email and collaboration suite", "Travel agent", "", ""],
    ["CEO office", "Media and public relations", "Manage media contacts and publications", "Legitimate interest", "Names, contact details, photos, quotes", "Journalists, staff, customers", "The person; public sources", "Contact list", "PR agency", "", ""],
    ["HR and admin", "Recruitment", "Assess candidates and make offers", "Legitimate interest", "CV, contact details, interview notes, references", "Candidates, referees", "The person; recruiters", "Recruitment system", "Recruitment agencies", "", ""],
    ["HR and admin", "Pre-employment checks", "Confirm qualifications and suitability", "Legal obligation", "Certificates, background check result", "Candidates", "The person; screening provider", "HR system", "Screening provider", "S", ""],
    ["HR and admin", "Employee records and contracts", "Manage the employment relationship", "Performance of an agreement", "Name, ID number, contract, role, salary", "Staff", "The person", "HR system", "HR system provider", "", ""],
    ["HR and admin", "Payroll and social insurance", "Pay staff and make legal contributions", "Legal obligation", "Name, ID number, salary, bank account", "Staff", "HR system", "Payroll system", "Payroll provider; bank; social insurance authority", "", ""],
    ["HR and admin", "Medical insurance and benefits", "Provide benefits to staff and families", "Performance of an agreement", "Name, date of birth, family members, health declarations", "Staff, family members", "The person", "HR system", "Insurer; broker", "S", ""],
    ["HR and admin", "Leave, sickness and occupational health", "Manage absence and safety at work", "Legal obligation", "Leave dates, sick notes, accident reports", "Staff", "The person; doctor", "HR system", "Occupational health provider; labour authority", "S", ""],
    ["HR and admin", "Visas and work permits", "Sponsor and renew permits", "Legal obligation", "Passport, permit, family details", "Staff, family members", "The person", "HR system; government portal", "Immigration authority; agents", "", ""],
    ["HR and admin", "Performance, training and discipline", "Develop staff and handle conduct", "Legitimate interest", "Reviews, courses, warnings", "Staff", "Managers", "HR system", "Training provider", "", ""],
    ["HR and admin", "Leavers", "End employment and remove access", "Legal obligation", "Exit details, final pay, equipment", "Former staff", "HR system", "HR system", "Payroll provider", "", ""],
    ["HR and admin", "CCTV and building access", "Protect people and premises", "Legitimate interest", "Video, badge number, entry times", "Staff, visitors", "Cameras; access system", "CCTV system; access system", "Security company; landlord", "M", "a:cctv"],
    ["HR and admin", "Visitor register", "Know who is on the premises", "Legitimate interest", "Name, employer, time of visit", "Visitors", "The person", "Visitor register", "Security company", "", ""],
  ].map((r, i) => ({ i, dept: r[0], activity: r[1], purpose: r[2], basis: r[3], cats: r[4], subjects: r[5], source: r[6], systems: r[7], recipients: r[8], scr: r[9], when: r[10] }));
  const SCRM = { S: ["t_sensitive", "g_special", "q_special"], A: ["t_tech", "g_eval"], M: ["t_monitor", "g_monitor"], L: ["t_linking", "g_match"], K: ["t_capacity", "g_vuln", "u_child"] };
  const fits = (r, q, sector) => r.when.split(" ").filter(Boolean).every((w) => { const [t, v] = w.split(":"), l = v.split(","); return t === "s" ? l.includes(sector) : (q.acts || []).some((a) => l.includes(a)); });

  /* ---------- Clause checks ----------
     For each document type: how to recognise it, and the clauses it needs. [key, title, law area, patterns, text to insert] */
  const C = (k, t, n, rx, txt) => ({ k, t, n, rx, txt });
  const CLAUSES = {
    policy: { rx: /(data (protection|privacy)|privacy) (policy|framework)/i, c: [
      C("scope", "Scope and laws that apply", 8, [/scope/i, /appl(y|ies) to/i], (k) => `This policy applies to all staff, contractors and processors of ${k.e}, and to personal data in any format. The laws that apply are: ${k.laws}.`),
      C("gov", "Roles, and the Data Protection Officer", 16, [/data protection officer|\bDPO\b/i, /responsib|accountab/i], () => "The Data Protection Officer advises, monitors compliance, handles regulators and reports to senior management at least every [six months]. Department heads own their processing activities."),
      C("basis", "Legal bases and consent", 1, [/(legal|lawful) bas[ie]s/i, /consent/i], () => "Every processing activity has a legal basis, recorded before it starts. Consent is specific, recorded and as easy to withdraw as to give."),
      C("li", "Legitimate interest assessment", 1, [/legitimate interest/i], () => "Where an activity relies on legitimate interest, a balancing assessment is written and approved before it starts. Legitimate interest is not used where the law excludes it."),
      C("notice", "Privacy notices", 2, [/privacy (notice|statement)|inform (the )?(data subjects|individuals|people)/i], () => "People receive a privacy notice when their data is collected, or within the legal time limit when it comes from someone else."),
      C("min", "Purpose limits and minimum data", 5, [/minimi[sz]/i, /purpose/i], () => "Only data needed for the stated purpose is collected. A new purpose needs a new check of the legal basis."),
      C("acc", "Accuracy", 7, [/accura/i], () => "Data is kept accurate. Corrections are passed on to everyone who received the data."),
      C("ret", "Retention and destruction", 6, [/retention|retain/i, /destr(oy|uction)|delet|dispos/i], () => "Each activity has a retention period. Data is destroyed or anonymised when the period ends, and the destruction is recorded."),
      C("sec", "Security measures", 8, [/encrypt/i, /access control|least privilege|role-based/i, /security/i], () => "Security measures match the risk. They include access control, encryption, logging, testing and staff training."),
      C("dpia", "Impact assessments", 10, [/impact assessment|\bDPIA\b/i], () => "New or changed activities are screened. High-risk activities start only after an approved impact assessment."),
      C("ropa", "Record of processing", 17, [/record of processing|\bRoPA\b|register of processing/i], () => "Each department keeps its entries in the record of processing current and reviews them every [six months]."),
      C("rights", "Rights of individuals", 3, [/data subject|individual.{0,20}right|rights? (of|to) (access|erasure|correct)/i], () => "Every data subject may use the rights the law gives, including access, correction and deletion. Requests are logged on the day they arrive and answered within the legal time limit."),
      C("proc", "Processors and sharing", 4, [/processor|third[- ]part(y|ies)|vendor/i], () => "Processors are checked before they are engaged and sign the terms the law requires. Data is shared only under a legal basis and a written agreement."),
      C("xfer", "Transfers abroad", 15, [/transfer/i, /abroad|outside|cross[- ]border|another country|international/i], () => "Data is stored in or seen from another country only after the transfer is assessed and a mechanism the law allows is in place."),
      C("sens", "Sensitive data", 11, [/sensitive|special categor/i, /health|biometric/i], (k) => `${k.sens} is processed only under a specific legal condition, and access is limited to the fewest people needed.`),
      C("mkt", "Direct marketing", 13, [/marketing/i], () => "Marketing messages are sent only on the basis the law requires. Every message offers an easy way to opt out."),
      C("kids", "Children's data", 12, [/child|minor|guardian/i], () => "Age is checked where children may use the service, and a parent or guardian consents where the law requires."),
      C("breach", "Breach reporting", 9, [/breach/i, /notif|report/i], () => "Staff report a suspected breach at once. The DPO decides on notification within the legal deadlines."),
      C("train", "Training and consequences", 8, [/training|awareness/i], () => "All staff complete training when they join and every year. Breaches of this policy may lead to disciplinary action."),
      C("ctrl", "Owner, approval and review", 8, [/approved by|approval/i, /review(ed)? (date|annually|every|at least)|next review|version/i], () => "Document owner: [Name, title]. Approved by: [Name, title]. Version and date: [1.0, date]. Next review: [Date]."),
    ] },
    notice: { rx: /privacy (notice|statement)|notice to (customers|individuals)|how we use your (data|information)/i, c: [
      C("who", "Who is responsible, and how to contact them", 2, [/contact/i, /controller|who we are|about us|company/i], (k) => `${k.e}, [address], decides how your data is used. Contact: [privacy email and phone].`),
      C("dpo", "Data Protection Officer contact", 16, [/data protection officer|\bDPO\b/i], (k) => `Data Protection Officer: ${k.rt.dpo || "[Name or function, email]"}.`),
      C("data", "Data collected", 2, [/(data|information) we collect|collect/i], (k) => `We collect: ${k.uniq("cats") || "[list the data]"}.`),
      C("why", "Purposes", 2, [/purpose|why we use|we use (your|the)/i], (k) => `We use your data to: ${k.uniq("purpose") || "[list the purposes]"}.`),
      C("basis", "Legal basis for each purpose", 1, [/(legal|lawful) bas[ie]s|legitimate interest/i], () => "For each purpose we rely on this legal basis: [match each purpose to consent, agreement, legal duty or another basis]."),
      C("opt", "What is optional, and what happens if it is not given", 2, [/optional|mandatory|required to provide|if you do not provide/i], () => "Fields marked as required are needed to [purpose]. Without them we cannot [service]. Other fields are optional."),
      C("recip", "Who receives the data", 4, [/share|disclos|recipient|third part/i], (k) => `We share data with: ${k.uniq("recipients") || "[categories of recipients]"}.`),
      C("xfer", "Transfers abroad", 15, [/transfer/i, /abroad|outside|another country|international/i], (k) => `Some data is stored in or seen from: ${k.uniq("xdest") || "[countries, or state that none is]"}. We protect it by [mechanism].`),
      C("ret", "How long data is kept", 6, [/retain|retention|how long|keep your/i], () => "We keep your data for [period for each purpose, or how it is set]. Then we delete or anonymise it."),
      C("rights", "Rights, and how to use them", 3, [/your rights|right to/i, /access|correct|delet|eras/i], () => "You can ask to access, correct, copy or delete your data, and withdraw consent at any time. Write to [contact]. We reply within the legal time limit."),
      C("complain", "Right to complain to the regulator", 3, [/complain|supervisory authority|regulator|lodge/i], () => "You can complain to [name and website of the regulator]."),
      C("auto", "Automated decisions", 14, [/automated|profil|artificial intelligence/i], () => "We use automated decisions for [purpose]. You can ask for an explanation and for a person to review the decision."),
      C("sec", "How data is protected", 8, [/secur|protect your/i], () => "We protect data with access controls, encryption and monitoring."),
      C("chg", "Date and changes", 2, [/last updated|effective (date|from)|changes to this/i], () => "Last updated: [date]. We tell you about important changes by [channel]."),
    ] },
    dsr: { rx: /(data subject|rights?|access) requests?( |-)?(procedure|policy|handling|process)|\bDSA?R\b/i, c: [
      C("rights", "Every right the law gives", 3, [/access/i, /correct|rectif/i, /eras|delet|destr/i], () => "This procedure covers information, access, a copy, correction, destruction, withdrawal of consent and any other right listed in the laws that apply."),
      C("chan", "Channels for requests", 3, [/email|portal|form|channel/i], () => "Requests can be sent by [email], [web form] and [branch or phone]. Staff pass on any other request the same day."),
      C("idv", "Identity check", 3, [/identity|verify|verif/i], () => "Identity is checked in proportion to the risk. Extra documents are asked for only when there is a real doubt."),
      C("time", "Time limits", 3, [/\b\d+\s*(calendar |working |business )?(days|month)/i, /within/i], (k) => `Time limits: ${k.jp("rights").map((x) => x.join(": ")).join("; ")}.`),
      C("refuse", "Refusals and extensions", 3, [/refus|reject|declin/i, /extend|extension/i], () => "A refusal or extension is explained in writing, with the legal reason and how to complain."),
      C("log", "Request register", 3, [/register|log/i], () => "Every request is logged with its date, type, identity check, decision and reply date."),
      C("proc", "Processors and recipients", 4, [/processor|recipient|third part/i], () => "Processors are asked to help within [5] days. Recipients are told of corrections and deletion."),
      C("role", "Who does what", 16, [/responsib|owner|\bDPO\b/i], () => "The DPO owns the procedure. System owners search for the data. Legal checks exceptions."),
    ] },
    retention: { rx: /retention|destruction|disposal/i, c: [
      C("sched", "Schedule with a period for each record", 6, [/schedule/i, /\b\d+\s*(years?|months?|days)/i], () => "The schedule gives a period for every activity in the record of processing, with the law or reason behind it."),
      C("start", "Event that starts the period", 6, [/from the (date|end)|after (the )?(end|terminat|clos|last)/i], () => "Each period starts at a stated event, such as the end of the contract. Data is deleted or anonymised after the end of the period."),
      C("meth", "Disposal methods", 6, [/shred|wip|secure(ly)? (delet|destr)|dispos|degauss/i], () => "Paper is shredded. Electronic records are deleted so that they cannot be recovered, including copies and backups."),
      C("anon", "Anonymisation", 6, [/anonymi/i], () => "Data may be kept after the period only if it is anonymised and nobody can be identified again. The DPO approves the method."),
      C("hold", "Legal hold", 6, [/legal hold|litigation|suspend|investigation/i], () => "Destruction stops when a claim, audit or regulator requires the records. Legal approves and lifts the hold."),
      C("rec", "Destruction record", 6, [/certificate|record of (destruction|disposal)|destruction (log|record|register)/i], () => "Each destruction is recorded: what, when, how and who approved it."),
      C("proc", "Processors", 4, [/processor|vendor|third part/i], () => "Processors return or delete data when the service ends and confirm it in writing."),
      C("role", "Responsibilities and review", 6, [/responsib|owner/i, /review/i], () => "Department heads apply the schedule. The DPO reviews it every year."),
    ] },
    brp: { rx: /(breach|incident)( response| notification| management)?( procedure| policy| plan|$)/i, c: [
      C("def", "What counts as a breach", 9, [/breach (means|is)|definition|unauthori[sz]ed/i], () => "A personal data breach is any loss, destruction, alteration, disclosure of or access to personal data that was not authorised."),
      C("report", "Internal reporting", 9, [/report (to|immediately|within)|escalat/i], () => "Staff report immediately any suspected breach to [security contact], day or night."),
      C("team", "Response team and roles", 9, [/team|roles/i, /\bDPO\b|data protection officer|legal/i], () => "The response team is the incident lead, the DPO, information security, legal and communications. Names and 24-hour contacts are in the annex."),
      C("assess", "Risk assessment", 9, [/assess|severity|risk/i], () => "The team records the data, the number of people, the countries and the likely harm."),
      C("reg", "Notice to the regulator, with the deadline", 9, [/regulator|authority|commission/i, /\b(72|24|48)\s*hours?|within/i], (k) => `Deadlines: ${k.jp("breach").map((x) => x.join(": ")).join("; ")}. The time runs from the moment the organisation becomes aware.`),
      C("ppl", "Notice to the people affected", 9, [/(notify|inform|tell).{0,60}(data subjects|individuals|customers|people)/i], () => "People are told when the law requires it: what happened, the likely effects, what we did and what they can do."),
      C("proc", "Breaches at processors", 4, [/processor|vendor|third part/i], () => "Processors report a breach without delay, and within [24] hours."),
      C("log", "Breach register and lessons learned", 9, [/register|log/i, /lessons|root cause|post[- ]incident/i], () => "Every breach is logged, including those not notified and the reason. Causes and actions are reviewed within 30 days."),
      C("test", "Yearly test", 9, [/test|exercise|simulation|drill/i], () => "The procedure is tested every year, and the result is recorded."),
    ] },
    dpa: { rx: /data processing (agreement|addendum|terms)|processor agreement|\bDPA\b/i, c: [
      C("desc", "Subject, duration, purpose, data and people", 4, [/subject[- ]matter|nature and purpose/i, /categories of (personal data|data subjects)|types? of personal data/i], () => "Annex 1 states the subject, duration, nature and purpose of the processing, the types of data and the groups of people."),
      C("a", "(a) Only on documented instructions", 4, [/instructions/i], () => "The Processor processes personal data only on the Controller's documented instructions, including for transfers. If the law requires otherwise, it tells the Controller first unless the law forbids that."),
      C("b", "(b) Confidentiality", 4, [/confidential/i], () => "Everyone authorised to process the data is bound by confidentiality."),
      C("c", "(c) Security", 8, [/security measures|technical and organi[sz]ational/i], () => "The Processor applies the security measures in Annex 2, which match the risk."),
      C("d", "(d) Sub-processors", 4, [/sub-?processor|subcontract/i], () => "The Processor engages a sub-processor only with the Controller's prior written authorisation, binds it to the same duties, and stays liable for it."),
      C("e", "(e) Help with individuals' rights", 3, [/assist|help/i, /data subject|rights|requests/i], () => "The Processor helps the Controller answer requests from individuals, and passes on any request it receives within [2] days."),
      C("f", "(f) Help with security, breaches and DPIAs", 9, [/breach/i, /impact assessment|\bDPIA\b|assist/i], () => "The Processor reports a breach without undue delay, and within [24] hours. It helps with security, breach notices, impact assessments and consultation with regulators."),
      C("g", "(g) Return or deletion at the end", 6, [/return|delet/i, /terminat|expir|end of/i], () => "When the services end, the Processor deletes or returns all data, as the Controller chooses, within [30] days and confirms it in writing."),
      C("h", "(h) Proof of compliance and audits", 4, [/audit|inspect/i], () => "The Processor gives the information needed to show compliance and allows audits. It tells the Controller at once if an instruction appears to break the law."),
      C("x", "Transfers abroad", 15, [/transfer/i, /countr|abroad|outside|international/i], () => "Data is stored and seen only in the countries listed in Annex 1. A new country needs prior approval and a valid transfer mechanism."),
    ] },
    consent: { rx: /consent (form|wording|statement|procedure)|withdrawal of consent/i, c: [
      C("who", "Who asks, and why", 1, [/purpose/i, /consent/i], (k) => `${k.e} asks for your consent to use [data] for [one purpose].`),
      C("sep", "Separate choice for each purpose", 1, [/separate|each purpose|tick|☐|checkbox/i], () => "☐ I agree to the use of my data for [purpose 1]. ☐ I agree to the use of my data for [purpose 2]. No box is ticked in advance."),
      C("wd", "How to withdraw", 1, [/withdraw/i], () => "You can withdraw at any time at [channel]. It is as easy as giving consent and does not affect earlier use."),
      C("free", "No condition of service", 1, [/voluntary|free(ly)?|not (a )?condition|refus/i], () => "You can refuse. The service does not depend on this consent, unless the service itself needs the data."),
      C("rec", "Record of consent", 1, [/record|date|signature/i], () => "We record who consented, when, how and to which wording."),
      C("kids", "Parent or guardian", 12, [/guardian|parent/i], () => "For a person under [age], a parent or guardian gives consent, and we check their authority."),
    ] },
    hrnotice: { rx: /(employee|staff|hr|candidate|recruitment) privacy|privacy.{0,12}(employee|staff|candidate)/i, c: [
      C("data", "Staff data and purposes", 2, [/payroll|salary|recruit/i, /purpose/i], () => "We use staff data for recruitment, contracts, pay, benefits, leave, training, safety and legal duties."),
      C("basis", "Legal bases", 1, [/(legal|lawful) bas/i], () => "We rely on the employment contract and legal duties. Consent is used only where staff have a real choice."),
      C("mon", "Monitoring and CCTV", 2, [/monitor|CCTV|log/i], () => "We monitor systems and premises for security. Logs and video are kept for [period] and seen only by [roles]."),
      C("hlt", "Health data", 11, [/health|medical/i], () => "Medical data is used only for insurance, sick leave and safety, and only authorised staff see it."),
      C("recip", "Recipients", 4, [/share|disclos|insurer|provider/i], () => "We share data with payroll and insurance providers and with public authorities."),
      C("ret", "Retention", 6, [/retain|retention|keep/i], () => "Candidate data is kept for [period]. Staff files are kept for [period] after employment ends."),
      C("rights", "Rights and contact", 3, [/right/i, /contact|email/i], () => "Staff can ask to access or correct their data at [contact]."),
    ] },
    vendor: { rx: /(vendor|supplier|third[- ]party) (due diligence|assessment|risk|management|policy)|outsourcing policy/i, c: [
      C("pre", "Checks before signing", 4, [/due diligence|assess/i], () => "Due diligence comes first. No vendor receives personal data before it completes the security and privacy questionnaire and the DPO approves it."),
      C("tier", "Risk levels", 4, [/tier|critical|high risk|risk (level|rating)/i], () => "Vendors are rated high, medium or low by data type, volume, location and access."),
      C("dpa", "Required contract terms", 4, [/agreement|contract/i, /processor|data protection/i], () => "Each vendor that processes data signs the data processing agreement before it gets access."),
      C("sub", "Sub-processors", 4, [/sub-?processor|subcontract/i], () => "Vendors list their sub-processors and ask before adding one."),
      C("loc", "Countries and transfers", 15, [/locat|countr|transfer/i], () => "The countries of storage and remote access are recorded and approved."),
      C("mon", "Ongoing review", 4, [/annual|monitor|periodic|review/i], () => "High-risk vendors are reviewed every year, and others every [two] years."),
      C("exit", "Exit", 6, [/exit|terminat|return|delet/i], () => "At the end, data is returned or deleted, access is removed, and the vendor confirms it."),
    ] },
    aipol: { rx: /\bAI\b.{0,20}(policy|governance)|artificial intelligence.{0,20}policy/i, c: [
      C("inv", "Register of AI systems", 14, [/inventory|register/i], () => "Every AI system is registered with its owner, purpose, data and provider before use."),
      C("risk", "Risk classes", 14, [/risk/i, /classif|high[- ]risk|prohibited/i], () => "Each system is given a risk class. Prohibited uses are not allowed."),
      C("data", "Rules on data entered", 5, [/personal data|confidential/i], () => "Personal or confidential data is entered only in tools approved for that data."),
      C("hum", "Human review", 14, [/human|oversight|review/i], () => "A person reviews any decision that significantly affects someone, and can change it."),
      C("tell", "Telling people", 2, [/inform|transparen|disclos/i], () => "The organisation informs people when they deal with an AI system or when it makes a decision about them."),
      C("test", "Testing for accuracy and bias", 14, [/bias|accura|test/i], () => "Systems are tested for accuracy and bias before launch and every [six months]."),
    ] },
  };
  /* File types a client can upload. tpl links a type to its clause checks and template. */
  const FT = [["", "Not identified"], ["policy", "Data protection policy"], ["notice", "Privacy notice"], ["hrnotice", "Staff or candidate privacy notice"], ["dsr", "Rights request procedure"], ["retention", "Retention policy or schedule"], ["brp", "Breach response procedure"], ["consent", "Consent form or procedure"], ["dpa", "Processor contract"], ["vendor", "Vendor management policy"], ["aipol", "AI policy"], ["dpia", "Impact assessment"], ["ropa", "Record of processing"], ["sec", "Security policy or report"], ["cert", "Certificate or audit report"], ["org", "Organisation chart or DPO appointment"], ["reg", "Registration or licence"], ["other", "Other"]];
  const FTRX = [["hrnotice", CLAUSES.hrnotice.rx], ["dpa", CLAUSES.dpa.rx], ["dpia", /impact assessment|\bdpia\b/i], ["ropa", /record of processing|\bropa\b/i], ["brp", /breach|incident response/i], ["dsr", CLAUSES.dsr.rx], ["retention", CLAUSES.retention.rx], ["aipol", CLAUSES.aipol.rx], ["vendor", CLAUSES.vendor.rx], ["consent", CLAUSES.consent.rx], ["notice", CLAUSES.notice.rx], ["policy", CLAUSES.policy.rx], ["cert", /certificate|iso[ /]?(iec )?27|soc ?2|audit report/i], ["sec", /security (policy|standard)|penetration test|access control/i], ["org", /organi[sz]ation chart|appointment of|job description/i], ["reg", /registration|licen[cs]e/i]];
  const fileType = (name, text) => { const n = String(name).replace(/[_\-.]+/g, " "), h = String(text || "").slice(0, 1500); return (FTRX.find(([, rx]) => rx.test(n)) || FTRX.find(([, rx]) => rx.test(h)) || ["other"])[0]; };
  /* Files that show a law area in practice, in the order to ask for them. */
  const AREAF = { 1: ["consent"], 2: ["notice", "hrnotice"], 3: ["dsr"], 4: ["dpa", "vendor"], 6: ["retention"], 8: ["policy", "sec", "cert"], 9: ["brp"], 10: ["dpia"], 14: ["aipol"], 16: ["org"], 17: ["ropa"], 18: ["reg"] };
  const firstHit = (rx, text) => { const m = rx.exec(text); if (!m) return ""; const a = Math.max(0, text.lastIndexOf(" ", Math.max(0, m.index - 50)) + 1); return text.slice(a, m.index + m[0].length + 70).replace(/\s+/g, " ").trim(); };
  /* Present: every pattern is found. Weak: some are. Missing: none is. This finds wording; a person judges whether it is enough. */
  function check(type, text, on) {
    const d = CLAUSES[type]; if (!d) return [];
    return d.c.filter((c) => !on || on(c.n)).map((c) => { const h = c.rx.map((r) => firstHit(r, text)).filter(Boolean); return { k: c.k, t: c.t, n: c.n, st: h.length === c.rx.length ? "ok" : h.length ? "weak" : "miss", q: h[0] || "" }; });
  }
  /* The four groups initiatives are delivered in, and the Phase 4 module that produces the work. */
  const GROUPS = [["POL", "Policies", "Governance, policies, notices and rules"], ["SYS", "Systems and technology", "Controls, platforms, data architecture and tools"], ["PRO", "Processes", "How people run the record, assessments, requests, breaches, vendors and transfers"], ["LRN", "Learning", "Training, scripts and awareness"]];
  const GO = { A1: "4.4", A4: "4.4", A8: "4.4", A2: "4.1", B1: "1.4", B3: "4.2", B4: "4.1", B5: "4.1", B6: "4.1", B7: "4.1", B8: "4.1", C1: "4.1", C4: "4.3", C5: "4.3", C11: "4.3", C2: "4.5", C3: "4.5", D1: "4.4", D2: "4.1", D4: "4.1", D5: "4.4" };
  return { LEGAL, ACTS, SUBJ, DATA, SENS, SYS, VEND, VOL, YNN, flags, RL, SCRM, fits, CLAUSES, FT, fileType, AREAF, check, GROUPS, GO };
})();
