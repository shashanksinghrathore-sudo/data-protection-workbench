// Sector rules and cybersecurity controls as assessable requirements. Every row:
// [reference, title, requirement (our wording, not the official text), law areas it supports, initiative, typical evidence]
// "verified": structure and content read in the official document. "summary": built from the Atlas summary and
// general knowledge of the instrument; confirm each row against the official text before relying on it.
export const sets = [
{ id:"SA-SFDA-DH", key:"SA|SFDA Guidance on Digital Health Products (MDS-G027)", src:"SFDA MDS-G027, version 1.0 (11 August 2025)", status:"verified", basis:"Read in the official English text; requirement wording is ours.", reqs:[
["1.1","Intended use is defined","A written statement says what the product is for. Labels, instructions and marketing all match it.",[16],"A8","Intended-use statement"],
["1.2.1","Software qualification recorded","The software is tested against Figure 1 of the guidance and the result is recorded: medical device, accessory, or neither.",[16],"A8","Qualification record with reasons"],
["1.2.3","No treatment of injury, pain or a condition","The product does not claim to treat, manage or relieve a disease, disorder, condition or injury. The guidance lists an exercise app for chronic low back pain as digital therapeutics, which are generally regulated as medical devices.",[2,16],"A8","Wording review of app, reports and marketing"],
["1.2.8","Scoring and AI stay non-medical","Automated scoring or AI does not serve a medical purpose. If it does, the medical device rules for AI apply.",[14],"C11","Description of the scoring logic and human review"],
["2 (claims)","General wellness claim","Claims name no medical condition, or mention a chronic disease only in the sense of living well with it.",[2],"A8","Approved claims list"],
["2 (medical use)","Medical use by others is reported","If professionals use the product for a medical purpose and the maker knows, it is assessed, and the use is reported to SFDA promptly.",[16],"A8","Reporting procedure"],
["2.1","Not for medical purposes, in two languages","The labelling states clearly, in Arabic and in English, that the product is not intended for medical purposes.",[2],"B8","Screenshots and report template"]]},
{ id:"SA-MOH-TEL", key:"SA|Ministry of Health Legal Regulations for Telehealth Services", src:"MoH Legal Regulations for Telehealth Services (Digital Health Centre of Excellence)", status:"verified", basis:"Read in the Ministry's English document. That document says it was in force until 31 December 2021 and valid until March 2022: ask the Ministry for the current rules before relying on it.", reqs:[
["3-4","Is the service telehealth?","The entity has recorded whether its remote advice is a telehealth service. Only licensed facilities may provide one.",[18],"A8","Ministry's written reply; analysis"],
["5","Licence before the service starts","If it is telehealth, a licence or approval is in place before the service starts.",[18],"A4","Licence"],
["6-7","Licensed professionals","If it is telehealth, a physician leads diagnosis and treatment, and only credentialed professionals take part.",[16],"A8","List of professionals and licences"]]},
{ id:"SA-SCFHS", key:"SA|SCFHS practitioner classification and registration", src:"Saudi Commission for Health Specialties", status:"summary", basis:"Written from general knowledge; no official text was read. Confirm the rule for each profession.", reqs:[
["P-1","Who needs registration","Each person who assesses people or approves programs is listed with their profession and whether it must be registered.",[16],"A8","List of roles and professions"],
["P-2","Registration is valid","Health practitioners, such as physiotherapists and dietitians, hold a valid classification and registration.",[16,18],"A4","Registration records"]]},
{ id:"SA-ECOM", key:"SA|E-Commerce Law", src:"E-Commerce Law", status:"verified", basis:"Articles 5 to 8 read in the official English text; the Implementing Regulation was not read.", reqs:[
["5(1)","Retention and protection","Customer data is kept only as long as the transaction needs or as agreed, and is protected, also at agents.",[6,8],"B5","Retention schedule"],
["5(2)","Use and disclosure","Customer data is not used for unauthorised purposes or disclosed without consent or a legal requirement.",[1],"C1","Consent and disclosure records"],
["6","Seller information","The shop shows the seller's name, address, contacts and commercial registration.",[2],"B8","Screenshots"],
["7-8","Contract terms and invoice","Customers get the terms, the main features, the total price and an itemised invoice.",[2],"B8","Terms; sample invoice"]]},
{ id:"SAMA-CSF", key:"SA|SAMA Cyber Security Framework", src:"SAMA Cyber Security Framework v1.0 (May 2017)", status:"verified", basis:"Domain and subdomain numbering read in the SAMA rulebook; requirement wording is ours.", scale:"SAMA maturity 0 to 5; level 3 is the minimum. C here means level 3 or above, P level 2, N level 0 or 1.", reqs:[
["3.1.1","Cyber security governance","A cyber security committee mandated by the board and an independent cyber security function oversee protection of information, including customer data.",[16],"A1","Committee charter; CISO appointment"],
["3.1.3","Cyber security policy","An approved, communicated and periodically reviewed cyber security policy covers the protection of customer and other confidential data.",[8],"A2","Policy with approval and review dates"],
["3.1.6","Awareness and training (3.1.6-3.1.7)","Staff, third parties and customers receive cyber security awareness, and staff with security duties receive role training.",[8],"D5","Training plan and completion records"],
["3.2.1","Cyber security risk management","Cyber risks to information assets, including personal data, are identified, assessed, treated and monitored under a defined process.",[8,10],"C3","Risk register; risk treatment plans"],
["3.2.2","Regulatory compliance","A process identifies and monitors the laws and regulations that apply to information security, including data protection law.",[16,18],"A3","Compliance register"],
["3.2.4","Review and audits (3.2.4-3.2.5)","Critical information assets are reviewed periodically and the cyber security function is independently audited.",[8],"A3","Review and audit reports"],
["3.3.3","Asset management","An accurate inventory of information assets records owner, custodian and classification.",[8,17],"B4","Asset inventory with classification"],
["3.3.5","Identity and access management","Access follows need-to-have and need-to-know; it is approved, reviewed and removed on leaving, with multi-factor authentication for sensitive access.",[8,11],"C3","Access matrix; review evidence"],
["3.3.9","Cryptography","A cryptographic standard sets where encryption is required and how keys are managed.",[8],"C2","Cryptography standard; encryption evidence"],
["3.3.11","Secure disposal of information assets","Information assets are disposed of securely when no longer needed, so data cannot be recovered.",[6],"B5","Disposal certificates"],
["3.3.14","Security event management","Security events are logged, monitored and analysed continuously.",[8,9],"C3","SIEM use cases; log retention"],
["3.3.15","Cyber security incident management","Incidents are handled under a defined process, and medium- and high-classified incidents are reported to SAMA at once.",[9],"B6","Incident procedure; reporting records"],
["3.3.17","Vulnerability management","Vulnerabilities are identified and fixed under a defined process, with periodic testing.",[8],"C2","Scan and penetration test reports"],
["3.4.1","Contract and vendor management","Security requirements are set in vendor contracts and compliance is monitored.",[4],"C5","Contracts; vendor reviews"],
["3.4.2","Outsourcing","SAMA's outsourcing rules are followed, and security is part of the outsourcing decision.",[4,15],"C5","Outsourcing register; SAMA no-objection"],
["3.4.3","Cloud computing","Cloud use is risk-assessed and approved, with data location, deletion and audit rights settled before contracting.",[4,15],"C4","Cloud risk assessment; SAMA approval"]]},
{ id:"SAMA-OUT", key:"SA|SAMA Rules on Outsourcing", src:"SAMA Rules on Outsourcing (No. 41027017, December 2019)", status:"summary", basis:"Written from the Atlas summary of the Rules; article numbers not shown.", reqs:[
["O-1","SAMA no-objection","SAMA's no-objection is obtained before any material outsourcing.",[4,18],"C5","No-objection letters"],
["O-2","Contract terms","A binding contract gives the bank, its auditors and SAMA access to the provider's records and premises.",[4],"C5","Contracts with access clause"],
["O-3","Contingency","Each material arrangement has a contingency plan.",[4,8],"C5","Contingency and exit plans"],
["O-4","Annual return","An annual outsourcing return is sent to SAMA.",[18],"A4","Filed returns"],
["O-5","Customer data","Customer data held by the provider is protected and stays confidential, and transfers abroad meet the PDPL Transfer Regulation.",[4,15],"C4","Transfer risk assessment"]]},
{ id:"SAMA-PSP", key:"SA|Payment Services Provider Regulations (Customer Protection: 11.6 Data protection and confidentiality)", src:"SAMA Payment Services Provider Regulations, s. 11.6", status:"verified", basis:"Section 11.6 as summarised in the Atlas.", reqs:[
["11.6-a","Protection of client data","Client and consumer data is protected and kept confidential.",[8],"C3","Data protection controls"],
["11.6-b","Agents and third parties","The same duty covers data held by agents and other third parties.",[4],"C5","Agent agreements"],
["11.6-c","Disclosure","Data is disclosed only under one of the listed exceptions.",[1,5],"C1","Disclosure policy and log"]]},
{ id:"SAMA-CIRC", key:"SA|SAMA circular on compliance with customer personal data protection instructions", src:"SAMA circular No. 44043873 (18 December 2022)", status:"verified", basis:"As summarised in the Atlas and the SAMA rulebook.", reqs:[
["C-1","No excessive data","Customers are not required to give personal data that the service does not need.",[5],"B5","Form and journey review"],
["C-2","Follow SDAIA, NDMO and SAMA rules","Processing follows SDAIA, NDMO and SAMA data protection rules.",[16],"A3","Compliance register"],
["C-3","Disclosure procedures","Procedures for disclosing customer data have been reviewed against the rules.",[1],"C1","Reviewed procedure"]]},
{ id:"SAMA-ITG", key:"SA|SAMA IT Governance Framework", src:"SAMA IT Governance Framework (2021)", status:"summary", basis:"Domains confirmed in the SAMA rulebook; subdomain wording is ours.", reqs:[
["3.1","IT governance and leadership","IT governance, strategy, policies and roles are approved and reviewed, with data owners named.",[16],"A1","IT governance charter"],
["3.2","IT risk management","IT risks, including risks to customer data, are assessed and treated.",[8,10],"C3","IT risk register"],
["3.3","IT operations","Backup, recovery, job, incident and problem management protect the availability and integrity of data.",[8,9],"C3","Backup and restore tests"],
["3.4","System change management","Changes and acquisitions are tested, approved and use masked or synthetic data outside production.",[5,8],"C2","Change records; test data policy"]]},
{ id:"NCA-ECC", key:"SA|Essential Cybersecurity Controls (ECC-2:2024)", src:"NCA Essential Cybersecurity Controls ECC-2:2024", status:"verified", basis:"Subdomains read in the official English text; requirement wording is ours.", scale:"NCA assesses through self-assessment, its compliance tool and field audits.", reqs:[
["1-2","Cybersecurity management (1-2, 1-4)","An independent cybersecurity function is set up, with defined and assigned roles.",[16],"A1","Organisation chart; role descriptions"],
["1-3","Cybersecurity policies and procedures","Policies and procedures are documented, approved, applied and reviewed.",[8],"A2","Policy set"],
["1-5","Cybersecurity risk management","A documented risk method is applied, including at project start and before engaging third parties or new technology.",[8,10],"C3","Risk methodology and register"],
["1-7","Compliance with laws and standards","National cybersecurity laws and approved international commitments are identified and met.",[16],"A3","Compliance register"],
["1-8","Periodical review and audit","Controls are reviewed by the cybersecurity function and audited by independent parties.",[8],"A3","Audit reports"],
["1-9","Cybersecurity in human resources","Screening, confidentiality terms and access removal cover staff before, during and after employment.",[8],"C3","Contracts; leaver checklist"],
["1-10","Awareness and training","An approved awareness programme runs, with specialised training for key roles.",[8],"D5","Training records"],
["2-1","Asset management","Information and technology assets are inventoried, classified and labelled.",[8,17],"B4","Asset register"],
["2-2","Identity and access management","Access uses least privilege, multi-factor authentication for remote and privileged access, and periodic review.",[8,11],"C3","Access reviews"],
["2-7","Data and information protection","Data and information are protected according to classification and the related national rules.",[5,8,11],"B4","Classification policy; DLP evidence"],
["2-8","Cryptography","Encryption follows the National Cryptographic Standards.",[8],"C2","Cryptography standard"],
["2-9","Backup and recovery","Backups cover critical assets, are protected and are tested.",[8],"C3","Restore test records"],
["2-10","Vulnerabilities and penetration testing (2-10, 2-11)","Vulnerabilities are assessed and fixed, and external services are penetration-tested.",[8],"C2","Test reports"],
["2-12","Event logs and monitoring","Security logs are collected, monitored continuously and kept for the required period.",[8,9],"C3","SIEM evidence"],
["2-13","Incident and threat management","Incidents are classified, handled and reported to the NCA.",[9],"B6","Incident plan; reports"],
["3-1","Resilience in business continuity","Cybersecurity requirements are part of business continuity and disaster recovery.",[8],"C3","BCP and DR tests"],
["4-1","Third-party cybersecurity","Contracts set confidentiality, secure removal of data at the end of service and incident notice.",[4,6],"C5","Contract clauses"],
["4-2","Cloud and hosting","Hosted data is classified, separated from other customers' data and returned in a usable form on exit.",[4,15],"C4","Cloud agreements"]]},
{ id:"NCA-DCC", key:"SA|Data Cybersecurity Controls (DCC-1:2022)", src:"NCA Data Cybersecurity Controls DCC-1:2022", status:"verified", basis:"Controls and data-level applicability read in the official document; requirement wording is ours.", scale:"Applicability depends on the data's classification: Public, Confidential, Secret or Top Secret.", reqs:[
["1-1","Periodical review and audit","These controls are reviewed at least annually and audited independently at least every two years (annually for Secret and Top Secret).",[8],"A3","Review and audit reports"],
["1-2","Human resources","Staff handling Confidential data or above sign that they will not use personal messaging, social media or cloud storage for it; Secret and above also needs vetting.",[8],"C3","Signed undertakings"],
["1-3","Awareness on data","Awareness covers data leakage, handling while travelling and in meetings, printers, disposal, insecure channels and removable media.",[8],"D5","Awareness content"],
["2-1","Access to data","Access to data is limited to approved privilege lists, managed through privileged access tools, and reviewed at least annually (quarterly for Secret and above).",[8,11],"C3","Privilege lists and reviews"],
["2-2","Systems that handle data","Patches are applied at least monthly and configurations are reviewed at least annually, more often for Secret and above.",[8],"C2","Patch and hardening records"],
["2-3","Mobile devices","Company devices are centrally managed with remote wipe; personal devices too, and they are banned for Secret and above.",[8],"C3","MDM reports"],
["2-4","Data and information protection","Data leakage prevention and rights management are used, and production data is masked before use elsewhere.",[5,8],"C2","DLP rules; masking evidence"],
["2-5","Cryptography","Encryption at rest and in transit meets the moderate level of the National Cryptographic Standards for Confidential data and the advanced level for Secret and above.",[8],"C2","Encryption configuration"],
["2-6","Secure data disposal","Disposal tools match the classification level, erasure is verified and a record of disposals is kept.",[6],"B5","Disposal log"],
["2-7","Printers, scanners and copiers","Requirements for printing and scanning Confidential data and above are defined and applied.",[8],"C3","Print policy"],
["3-1","Third parties","Third parties commit to secure disposal with evidence, report incidents immediately, and transfers abroad are verified and approved by the authorising official.",[4,9,15],"C5","Contracts; transfer approvals"]]},
{ id:"NDMO", key:"SA|National Data Management and Personal Data Protection Standards", src:"NDMO Data Management and Personal Data Protection Standards", status:"summary", derive:"dm", basis:"Rated in step 2.2 against the assessment questionnaire; the official specification wording is not in the library.", reqs:[] },
{ id:"NCNICC", key:"SA|Cybersecurity controls for non-critical private entities (NCNICC-1:2025)", src:"NCA NCNICC-1:2025", status:"summary", basis:"Themes only; control numbers not in the library.", reqs:[
["G","Governance","Cybersecurity responsibilities, policies and risk management are in place in proportion to the entity's size.",[8,16],"A2","Policies; named owner"],
["D","Defence","Access control, patching, backup, email and endpoint protection operate and are checked.",[8],"C3","Control evidence"],
["R","Incidents and resilience","Incidents are handled and reported as the NCA requires, and recovery is tested.",[9],"B6","Incident plan"],
["T","Third parties and cloud","Suppliers and cloud providers meet security requirements in their contracts.",[4],"C5","Contracts"]]},
{ id:"QCB-DHP", key:"QA|QCB Data Handling and Protection Regulation", src:"Qatar Central Bank Data Handling and Protection Regulation (2024)", status:"summary", basis:"Written from the Atlas summary; article numbers not in the library.", reqs:[
["Q-1","Data governance","The board approves data governance, ownership and classification for customer data.",[16],"A1","Data governance framework"],
["Q-2","Customer data protection","Customer data is collected and shared lawfully, with consent where required.",[1,2],"C1","Consent and disclosure records"],
["Q-3","Data security","Data is protected across its lifecycle: access, encryption, monitoring and disposal.",[8,6],"C3","Security standards"],
["Q-4","Data residency","The main processing environment stays in Qatar unless QCB has approved otherwise.",[15],"C4","Hosting map; QCB approval"],
["Q-5","Continuity","Backup and continuity arrangements for customer data are tested.",[8],"C3","Test reports"]]},
{ id:"QA-NIA", key:"QA|National Information Assurance Standard (v2.1)", src:"NCSA National Information Assurance Standard v2.1", status:"summary", basis:"Domains as listed in the Atlas summary.", reqs:[
["N-1","Governance and risk","An information security management system with risk management is in place.",[8,16],"A2","ISMS scope and risk register"],
["N-2","Asset and data handling","Data is labelled and handled under the National Data Classification Policy.",[8,17],"B4","Classification register"],
["N-3","Access and operations","Access, change, logging and cloud use are controlled.",[8],"C3","Control evidence"],
["N-4","Incidents and continuity","Incident response and continuity are planned and tested.",[9],"B6","Test records"]]},
{ id:"AE-ICTH", key:"AE|Federal Law No. (2) of 2019 Concerning the Use of Information and Communications Technology in Health Fields", src:"UAE Federal Law No. 2 of 2019", status:"summary", basis:"Written from the Atlas summary and general knowledge; confirm article references.", reqs:[
["H-1","Confidentiality of health data","Health information is used and disclosed only for health services or with consent, subject to the law's exceptions.",[11,1],"C1","Disclosure rules"],
["H-2","No storage or transfer abroad","Health data created in the UAE is not stored, processed or transferred abroad unless a ministerial exception applies.",[15],"C4","Hosting map; exception reference"],
["H-3","Accuracy and security","Health data is accurate, secure and available to authorised users.",[7,8],"C3","Access and integrity controls"],
["H-4","Retention","Health information is kept for the statutory minimum (generally 25 years from the last procedure; confirm).",[6],"B5","Retention schedule"]]},
{ id:"AE-CBOR", key:"AE|CBUAE Operational Risk Management Regulation (C 1/2026)", src:"CBUAE Regulation C 1/2026", status:"summary", basis:"Written from the Atlas summary.", reqs:[
["CB-1","Stress and penetration tests","Operational risk stress tests, including penetration testing, are run.",[8],"C2","Test reports"],
["CB-2","Continuity","Business continuity and disaster recovery cover critical operations.",[8],"C3","BCP and DR tests"],
["CB-3","Four-hour incident report","Incidents are reported to the CBUAE within four hours.",[9],"B6","Incident procedure with CBUAE clock"]]},
{ id:"BH-CBB", key:"BH|CBB Rulebook cyber security requirements", src:"Central Bank of Bahrain Rulebook", status:"summary", basis:"Written from the Atlas summary; rule numbers not in the library.", reqs:[
["B-1","Cyber risk management","The board approves and oversees cyber risk management.",[8,16],"A2","Board papers"],
["B-2","Testing","Security testing is done at the rulebook's frequency.",[8],"C2","Test reports"],
["B-3","Incident reporting","Cyber incidents are reported to the CBB as the rulebook requires.",[9],"B6","Incident procedure"]]},
{ id:"KW-CORF", key:"KW|Cyber and Operational Resilience Framework (CORF)", src:"Central Bank of Kuwait CORF (December 2025)", status:"summary", basis:"Three baselines as listed in the Atlas summary.", reqs:[
["K-1","Cyber resilience baseline","Cyber controls are assessed on the framework's maturity model.",[8],"C3","Maturity assessment"],
["K-2","Operational resilience baseline","Response, recovery and continuity are tested.",[8,9],"B6","Test reports"],
["K-3","Third-party risk baseline","Third parties are assessed, contracted and monitored.",[4],"C5","Third-party register"]]},
{ id:"KW-NBC", key:"KW|NCSC Decision No. 2 of 2026 on the National Basic Cybersecurity Controls", src:"Kuwait NCSC Decision No. 2 of 2026", status:"summary", basis:"Written from the Atlas summary.", reqs:[
["NB-1","Minimum controls","The mandatory minimum controls are in place or planned within the 18-month period (from April 2026).",[8],"C3","Control plan"],
["NB-2","Incident notice","Incidents are notified to the NCSC.",[9],"B6","Incident procedure"],
["NB-3","Licensed cloud","Cloud providers used are licensed in Kuwait.",[4,15],"C4","Provider licences"]]},
{ id:"EU-DORA", key:"EU|Digital Operational Resilience Act (DORA)", src:"Regulation (EU) 2022/2554", status:"summary", basis:"Chapter structure from the Regulation; confirm articles before relying on them.", reqs:[
["Art. 5-16","ICT risk management","The management body owns an ICT risk framework covering identification, protection, detection, response, recovery and backup.",[8,16],"C3","ICT risk framework"],
["Art. 17-23","ICT incidents","ICT incidents are classified and major ones reported to the competent authority.",[9],"B6","Classification and reporting procedure"],
["Art. 24-27","Resilience testing","A testing programme runs, with threat-led penetration testing where required.",[8],"C2","Test programme"],
["Art. 28-30","ICT third-party risk","A register of ICT contracts is kept and contracts hold the required terms, including data location and exit.",[4,15],"C5","Register of information; contracts"]]},
{ id:"US-HIPAA", key:"US|HIPAA Security Rule", src:"45 CFR Part 164 Subpart C", status:"summary", basis:"Section numbers from the Rule; confirm before relying on them.", reqs:[
["164.308","Administrative safeguards","A risk analysis, risk management, workforce training and contingency plan cover electronic health information.",[8,10],"C3","Risk analysis"],
["164.310","Physical safeguards","Facilities, workstations and media holding electronic health information are controlled.",[8,6],"C3","Media disposal records"],
["164.312","Technical safeguards","Access control, audit controls, integrity, authentication and transmission security are in place.",[8],"C2","Configuration evidence"],
["164.314","Business associates","Business associate agreements are signed with every vendor that handles health information.",[4],"C5","Signed agreements"]]},
{ id:"US-GLBA", key:"US|GLBA Safeguards Rule", src:"16 CFR Part 314", status:"summary", basis:"Written from general knowledge of 16 CFR 314.4; confirm before relying on it.", reqs:[
["314.4(a)","Qualified Individual","A Qualified Individual runs the information security programme and reports to the board.",[16],"A1","Appointment; board reports"],
["314.4(b)","Risk assessment","A written risk assessment drives the safeguards.",[8,10],"C3","Risk assessment"],
["314.4(c)","Safeguards","Access controls, data inventory, encryption, multi-factor authentication, disposal and logging are in place.",[8,6],"C2","Control evidence"],
["314.4(f)","Service providers","Service providers are selected, contracted and reassessed for security.",[4],"C5","Vendor reviews"],
["314.4(j)","Notice to the FTC","Events affecting 500 or more consumers are notified to the FTC within 30 days.",[9],"B6","Incident procedure"]]},
{ id:"US-FERPA", key:"US|Family Educational Rights and Privacy Act (FERPA)", src:"20 U.S.C. 1232g; 34 CFR Part 99", status:"summary", basis:"Written from general knowledge; confirm before relying on it.", reqs:[
["F-1","Access and amendment","Parents or eligible students can inspect education records and ask for corrections.",[3,7],"D2","Request procedure"],
["F-2","Disclosure","Personally identifiable information is disclosed only with written consent or under an exception, such as the school official exception for vendors.",[1,4],"C1","Vendor agreements"],
["F-3","Annual notice","Annual notice of rights is given and disclosures are recorded.",[2,17],"B8","Notice; disclosure log"]]},
{ id:"UK-AADC", key:"UK|Age Appropriate Design Code (Children's Code)", src:"ICO Age appropriate design code", status:"summary", basis:"Groups the 15 standards; confirm against the ICO code.", reqs:[
["S-1","Best interests and DPIA","The child's best interests come first and a DPIA covers the service.",[10,12],"B3","DPIA"],
["S-3","Age appropriate application","The user's age is established with proportionate certainty, or the standards apply to all users.",[12],"B7","Age assurance approach"],
["S-7","High privacy by default","Settings default to high privacy; geolocation and profiling are off by default.",[12,14],"B7","Default settings"],
["S-4","Transparency for children","Privacy information is concise and suited to the child's age.",[2,12],"B8","Child-friendly notice"]]},
{ id:"IN-RBILOC", key:"IN|RBI circular on storage of payment system data", src:"RBI circular of 6 April 2018", status:"summary", basis:"Written from the Atlas summary.", reqs:[
["R-1","Payment data stored only in India","The full end-to-end payment transaction data is stored only in India.",[15],"C4","Data location audit"],
["R-2","Audit report","A system audit report confirming storage in India has been given to the RBI.",[18],"A4","Audit report"]]},
{ id:"SG-TRM", key:"SG|MAS Technology Risk Management Guidelines", src:"MAS TRM Guidelines (January 2021)", status:"summary", basis:"Themes from the Atlas summary.", reqs:[
["T-1","Governance","The board and senior management oversee technology risk.",[8,16],"A1","Board reports"],
["T-2","Data and infrastructure security","Data in use, in transit and at rest is protected, with data loss prevention.",[8],"C2","DLP and encryption evidence"],
["T-3","Cloud and third parties","Third-party services are assessed before use and monitored.",[4],"C5","Assessments"],
["T-4","Cyber resilience","Monitoring, testing and incident response operate.",[9,8],"B6","Exercise reports"]]},
];
