/* Country detail outside Europe and the Gulf, and rules about who a law binds.
   Article numbers were read from the official texts or official translations where those could be opened (Switzerland, Brazil, India,
   South Korea, Nigeria, South Africa, Colombia, California); the rest is from the regulators' own guides. Draft: a lawyer confirms it. */

/* ---------- Sectors: a main one, and any others the organisation also works in ---------- */
const isSec = (s) => typeof s === "string" && Object.hasOwn(A.SECTORS, s);
const secsOf = (p) => [...new Set([p && isSec(p.sector) ? p.sector : "ALL", ...((p && Array.isArray(p.also) && p.also) || [])])].filter((s, i) => i === 0 || (s !== "ALL" && isSec(s)));
const secLabel = (c) => c.sectors.map((s, i) => (i ? A.SECTORS[s].charAt(0).toLowerCase() + A.SECTORS[s].slice(1) : A.SECTORS[s] || A.SECTORS.ALL)).join(", ");
// Activities that usually mean a second sector has rules to add.
const SECHINT = [["FIN", ["pay", "lend", "bank", "ins", "invest"]], ["HLT", ["clin", "tele", "lab", "trial"]], ["EDU", ["teach", "exam", "lms"]], ["TEL", ["telco"]], ["MED", ["platform"]], ["TRN", ["deliver"]], ["REA", ["tenancy"]], ["ENR", ["meter"]]];
const secHints = (c) => SECHINT.filter(([s, l]) => !c.sectors.includes(s) && l.some((a) => c.acts.includes(a))).map(([s]) => s);

/* ---------- Atlas entries that are not a duty on every organisation ----------
   [name, who it binds, test]. When the test fails the entry is kept for reference with the reason, never hidden. */
const LAWWHO = [
  [/adequacy decision|^Standard Contractual Clauses|International Data Transfer Agreement/i, "A transfer tool, not a duty in itself. Use it in the transfer check.", () => false],
  [/transforming the ANPD|Emirates Data Office|sanctions?\b.*(regulation|dosimetry)|regulation on sanctions/i, "Sets up or empowers the regulator. It places no separate duty on the organisation.", () => false],
  [/European Health Data Space/i, "Binds health care providers, makers of health record systems and holders of health data.", (c) => c.sectors.includes("HLT")],
  [/^Data Act$/i, "Binds makers of connected products and providers of cloud services.", (c) => c.acts.includes("iot") || c.acts.includes("b2b")],
  [/Data Governance Act|Free Flow of Non-Personal|Data Industry Act|Registration of Public Data|Geospatial/i, "Covers data sharing services, public data or non-personal data. Apply it only if the organisation does this.", (c) => c.pub],
  [/Investigatory Powers Act|Electronic Communications Privacy Act/i, "Binds telecom and communications services, and limits interception.", (c) => c.acts.some((a) => ["telco", "platform"].includes(a))],
  [/Foreign Adversaries/i, "Binds data brokers: businesses that sell data about people who are not their customers.", () => false],
  [/Biometric Information Privacy|Facial Recognition|^Biometrics Law|Biometric Processing/i, "Applies where biometric data is used.", (c) => c.data.includes("bio")],
  [/Children's Online Privacy|COPPA Rule/i, "Applies to services for children under 13, or where the organisation knows that a child uses the service.", (c) => c.flags.children],
  [/Consumer Data Right/i, "Binds designated sectors: banking, non-bank lending and energy.", (c) => c.sectors.includes("FIN") || c.sectors.includes("ENR")],
  [/small-scale personal information/i, "Eases some duties for small organisations.", () => S.profile.size === "S"],
];
function lawNote(r, c) { if (r[1] !== "D" || r[9] !== "ALL" || !(c.acts.length || c.data.length)) return ""; const x = LAWWHO.find((w) => w[0].test(r[5])); return x && !x[2](c) ? x[1] : ""; }

/* ---------- Sector rules for only part of a sector ---------- */
const SECWHO = [
  [/insur|IRDAI|NAIC|takaful/i, "insurers", (c) => c.acts.includes("ins") || c.licence === "INS"],
  [/\bSEBI\b|\bASIC\b|\bESMA\b|^SFC circular|\bSC Guidelines|securities markets/i, "investment firms", (c) => c.acts.includes("invest")],
  [/commercial banks|credit institutions|online banking|payment system|NYDFS|Basel|banking sector/i, "banks, payment firms and lenders", (c) => ["bank", "pay", "lend"].some((a) => c.acts.includes(a)) || !["ins", "invest"].some((a) => c.acts.includes(a))],
  [/medical device|MHRA|\bFDA\b|\bSFDA\b|DiGAV|\bHSA\b|\bTGA\b|ANVISA|Digital Medical Products|Medical Device Regulation/i, "makers of medical devices and health software", (c) => c.acts.includes("iot") || ((S.dpq || {})["s.meddev"] || {}).a === "y"],
  [/autonomous|automated (driv|vehicle)|level 4|NHTSA|connected vehicle|vehicle general safety|\brail\b|aviation|Part-IS|maritime|road vehicle|Automotive/i, "vehicle makers, rail, aviation or shipping", () => false],
  [/platform work|^Rider Law/i, "platforms that organise work, such as rides or deliveries", (c) => c.acts.includes("deliver")],
  [/Know Your Customer Digital/i, "the operator of the national platform", () => false],
  [/credit reporting act|credit information|digital lending/i, "lenders and users of credit reports", (c) => c.acts.includes("lend") || c.data.includes("credit")],
  [/^Copyright/i, "publishers and users of creative content, and it is not a data protection duty", () => false],
  [/Tennessee ELVIS|Deepfakes/i, "services that create or host copied voices and images", (c) => c.flags.ai && c.acts.includes("platform")],
  [/5G cybersecurity/i, "mobile network operators", (c) => c.acts.includes("telco")],
  [/adverse action/i, "lenders", (c) => c.acts.includes("lend")],
  [/certain responsible parties/i, "insurers, medical schemes, pension funds and employers that use health data", (c) => c.data.includes("hlt")],
];
const secFit = (name, c) => { if (!c.acts.length) return ""; const x = SECWHO.find((w) => w[0].test(name)); return x && !x[2](c) ? `Written for ${x[1]}, so it is not selected. Tick it if that fits.` : ""; };
// Sector rules that an activity brings in even when the sector was not chosen.
const SPECIAL = [[/^E-Commerce Law/i, (c) => ["shop", "deliver", "platform"].some((a) => c.acts.includes(a))], [/My Health My Data/i, (c) => c.data.includes("hlt")], [/Fair Credit Reporting/i, (c) => c.acts.includes("lend") || c.data.includes("credit")], [/Family Educational/i, (c) => c.acts.some((a) => ["teach", "lms", "exam"].includes(a))], [/Children's Online Privacy Code|age assurance/i, (c) => c.flags.children], [/Platform Work Directive|^Rider Law/i, (c) => c.acts.includes("deliver")], [/deceptive design/i, (c) => c.acts.includes("platform")], [/Do Not Call/i, (c) => c.flags.marketing], [/Article 5\(3\) ePrivacy/i, (c) => c.data.includes("dev")]];
const bySpecial = (r, c) => SPECIAL.some(([rx, t]) => rx.test(r[5]) && t(c));

/* ---------- Transfer grounds by country of origin ----------
   "derog" marks an exception for single transfers only. Outside the GDPR family, consent is often an ordinary ground, so it has its own key. */
// Origins with no general rule on transfers: only some destinations or kinds of data are limited.
const XFREE = { US: "no general limit on transfers, but the Department of Justice rule limits bulk sensitive data to some countries.", IN: "transfers are allowed unless the government restricts the country or a sector rule keeps the data in India." };
const N0 = ["", "Not assessed"], N1 = ["none", "None yet"];
const XNAT = {
  CH: [N0, ["adequacy", "Country on the Federal Council's list (FADP Art. 16(1), DPO Annex 1)"], ["scc", "Standard clauses recognised by the FDPIC, such as the EU SCCs adapted for Switzerland (Art. 16(2)(d))"], ["bcr", "Binding corporate rules approved by the FDPIC or an adequate authority (Art. 16(2)(e))"], ["adhoc", "Contract clauses or specific safeguards notified to the FDPIC (Art. 16(2)(b)-(c))"], ["derog", "Exception, such as explicit consent or a contract (Art. 17)"], N1],
  US: [N0, ["free", "No general restriction, and the DOJ bulk sensitive data rule was checked (28 CFR Part 202)"], ["cisa", "Restricted transaction allowed with the CISA security requirements (28 CFR Part 202)"], ["licence", "Licence or exemption under the Department of Justice rule"], N1],
  IN: [N0, ["free", "Destination is not restricted by the Central Government (DPDPA s. 16), and any order under DPDP Rules r. 15 was checked"], ["sector", "Sector rule met, for example RBI storage of payment data in India"], N1],
  SG: [N0, ["scc", "Contract giving comparable protection, for example the ASEAN Model Contractual Clauses (PDPA s. 26)"], ["bcr", "Binding corporate rules"], ["cert", "Recipient certified under APEC or Global CBPR, or PRP for processors"], ["law", "Recipient bound by a law with comparable protection"], ["consent", "Consent after a written summary of the protection abroad, or another prescribed case"], N1],
  JP: [N0, ["adequacy", "Country the PPC recognises as equivalent: EEA and UK (APPI Art. 28)"], ["scc", "Contract or group rules that keep an equivalent system at the recipient, checked regularly (Art. 28(3))"], ["cert", "Recipient certified under APEC CBPR"], ["consent", "Consent, after telling the person the country, its rules and the recipient's measures (Art. 28(2))"], N1],
  KR: [N0, ["consent", "Separate consent after the required notice (PIPA Art. 28-8)"], ["contract", "Entrusted processing or storage needed for a contract, disclosed in the privacy policy or by notice (Art. 28-8)"], ["cert", "Recipient certified as the PIPC prescribes (Art. 28-8)"], ["adequacy", "Country or body the PIPC recognises as equivalent (Art. 28-8)"], ["law", "Special provision in a law or treaty (Art. 28-8)"], N1],
  AU: [N0, ["steps", "Reasonable steps, usually a contract, so that the recipient follows the APPs (APP 8.1)"], ["law", "Recipient bound by a law or scheme that is substantially similar and enforceable (APP 8.2(a))"], ["consent", "Consent after being told that APP 8.1 will not apply (APP 8.2(b)), or another exception"], N1],
  NZ: [N0, ["processor", "Recipient only holds or processes the data for the organisation (Privacy Act 2020 s. 11), so IPP 12 does not apply"], ["scc", "Agreement with comparable safeguards, such as the Commissioner's model clauses (IPP 12)"], ["law", "Recipient subject to the Act or to comparable privacy law (IPP 12)"], ["consent", "Authorised by the person after being told that protection may not be comparable (IPP 12)"], N1],
  BR: [N0, ["adequacy", "Country the ANPD recognises as adequate (LGPD Art. 33(I))"], ["scc", "ANPD standard contractual clauses, used in full and unchanged (Resolution 19/2024)"], ["bcr", "Global corporate rules approved by the ANPD (Art. 33(II))"], ["adhoc", "Specific clauses approved by the ANPD (Art. 33(II))"], ["consent", "Specific and highlighted consent, or another case in Art. 33"], N1],
  AR: [N0, ["adequacy", "Country the AAIP treats as adequate (Law 25.326 Art. 12)"], ["scc", "AAIP model clauses (Resolution 198/2023 or Provision 60-E/2016)"], ["bcr", "Binding corporate rules that follow the AAIP guidelines"], ["consent", "Express consent, or another exception in Art. 12"], N1],
  CO: [N0, ["adequacy", "Country the SIC lists as adequate (Law 1581 Art. 26)"], ["processor", "Transmission contract with a processor abroad (Decree 1377 of 2013)"], ["approval", "Declaration of conformity from the SIC (Art. 26)"], ["consent", "Express and unambiguous authorisation, or another exception in Art. 26"], N1],
  NG: [N0, ["adequacy", "Law, rules, clauses, code or certification that give adequate protection (NDPA s. 41-42)"], ["consent", "Consent after being told of the risks, a contract, or another case in s. 43"], N1],
  ZA: [N0, ["law", "Recipient bound by a law with adequate protection (POPIA s. 72(1)(a))"], ["bcr", "Binding corporate rules (s. 72(1)(a))"], ["scc", "Binding agreement with adequate protection (s. 72(1)(a))"], ["consent", "Consent, a contract, or benefit of the person (s. 72(1)(b)-(e))"], N1],
  PH: [N0, ["contract", "Contract or other reasonable means that give comparable protection: the sender stays accountable (Data Privacy Act s. 21)"], ["cert", "Recipient certified under APEC or Global CBPR"], ["consent", "Consent of the person"], N1],
  UY: [N0, ["adequacy", "Country the URCDP treats as adequate (Law 18.331 Art. 23)"], ["scc", "Contract clauses or a code of conduct authorised by the URCDP"], ["consent", "Consent, a contract, or another exception in Art. 23"], N1],
  CA: [N0, ["contract", "Contract giving a comparable level of protection (PIPEDA accountability principle)"], ["pia", "Quebec: privacy impact assessment and written agreement before the data leaves Quebec (Act s. 17)"], N1],
};
const XNATN = { "US.free": "The rule bans or limits access to bulk sensitive data by countries of concern and people linked to them. Vendors, staff and investors count too.", "IN.free": "The government can restrict countries at any time. Significant Data Fiduciaries may have to keep listed data in India.", "BR.scc": "The clauses cannot be edited, and a page on the transfer must be published for the people concerned.", "CH.derog": "Exceptions are for single cases, not for regular transfers.", "KR.contract": "Tell people the data, the country, the time and method, the recipient, its purpose and retention, and how to refuse.", "JP.scc": "Check the recipient regularly, and give the person information on request." };
const XNATC = { CH: [["ctry", "Each destination country named in the privacy notice (FADP Art. 19(4))"]], US: [["doj", "Ownership and location of vendors and staff with access checked against the countries of concern"]], ZA: [["prior", "Prior authorisation checked where special or children's data goes to a country without adequate protection (POPIA s. 57)"]], BR: [["page", "Transfer explained on a public page"]], KR: [["pol", "Overseas transfers listed in the privacy policy"]], JP: [["rec", "Record of the transfer kept (APPI Art. 29)"]] };

/* ---------- National questions ----------
   [id, country or countries, area, core question it supports, when, statement, rule, priority] */
const hq = (k, ...v) => (q) => (q[k] || []).some((x) => v.includes(x)), any = (...f) => (q, F) => f.some((x) => x(q, F)), fl = (k) => (q, F) => !!F[k], yesQ = () => true;
// What US questions rest on when California's act is ruled out in step 1.1. An empty text drops the question.
const USNOCA = { collect: "", optout: "Most state privacy laws give a right to opt out of sale and targeted advertising", gpc: "Several state privacy laws", limit: "Most state privacy laws ask for opt-in consent", risk: "Several state privacy laws", coppa: "COPPA Rule, 16 CFR Part 312" };
const QNAT = [
  ["who", "US", 1, "1.0", yesQ, "The organisation has checked which state privacy laws apply to it, by income, number of residents and share of income from selling data.", "Each state sets its own thresholds. California's law covers staff and business contacts too", "H"],
  ["collect", "US", 2, "2.0", yesQ, "People see a notice when data is collected. It lists the types of data, the purposes, how long each is kept and whether it is sold or shared.", "CCPA § 1798.100 and 11 CCR § 7012", "H"],
  ["optout", "US", 3, "3.0", any(hq("acts", "ads", "mkt", "prof", "app", "loyal", "platform"), hq("data", "dev")), "The website and app have a \"Do Not Sell or Share My Personal Information\" link, or the combined privacy choices link, unless no data is sold or shared for cross-site advertising.", "CCPA § 1798.120 and 1798.135. Most other state laws also give a right to opt out of sale and targeted advertising", "H"],
  ["gpc", "US", 3, "3.0", any(hq("acts", "ads", "mkt", "prof", "app", "loyal", "platform"), hq("data", "dev")), "Browser opt-out signals, such as Global Privacy Control, are treated as a request to opt out of sale and sharing, and the visitor can see that it worked.", "11 CCR § 7025 and several other state laws", "H"],
  ["limit", "US", 11, "11.1", fl("sensitive"), "People can limit the use of their sensitive personal information, and states that need consent for it are covered.", "CCPA § 1798.121 in California; most other states ask for opt-in consent", "H"],
  ["risk", "US", 10, "10.0", any(fl("sensitive"), fl("ai"), hq("acts", "ads", "prof")), "A risk assessment is done before data is sold, shared, used for profiling or used to train decision tools, and before sensitive data is used.", "11 CCR § 7150-7157, in force since 1 January 2026, and several other state laws", "H"],
  ["coppa", "US", 12, "12.0", fl("children"), "A parent gives verifiable consent before data is collected online from a child under 13, and under-16s are asked before their data is sold or shared.", "COPPA Rule, 16 CFR Part 312; CCPA § 1798.120(c)", "H"],
  ["bipa", "US", 11, "11.0", hq("data", "bio"), "Biometric data is collected only after a written notice and release, with a public schedule for deleting it.", "Illinois Biometric Information Privacy Act; Texas and Washington have similar laws", "H"],
  ["hipaa", "US", 11, "11.1", hq("data", "hlt"), "For each use of health data, the organisation knows whether HIPAA applies, has signed business associate agreements where it does, and follows consumer health data laws where it does not.", "HIPAA, 45 CFR Parts 160 and 164; FTC Health Breach Notification Rule; Washington My Health My Data Act", "H"],
  ["bulk", "US", 15, "15.1", yesQ, "Access to large sets of sensitive data by countries of concern, or by vendors and staff linked to them, has been checked.", "Department of Justice rule, 28 CFR Part 202", "M"],
  ["notice", "IN", 2, "2.0", yesQ, "The consent notice stands on its own, lists each item of data and each purpose, and links to where people can withdraw consent, use their rights and complain to the Board.", "DPDPA s. 5; DPDP Rules r. 3, from 13 May 2027", "H"],
  ["lang", "IN", 2, "2.2", yesQ, "People can read the notice and the consent request in English or in any of the 22 languages in the Eighth Schedule to the Constitution.", "DPDPA s. 5(3) and 6(3)", "H"],
  ["cm", "IN", 1, "1.1", yesQ, "Consent records can take consent and withdrawals that reach the organisation through a registered consent manager.", "DPDPA s. 6(7)-(9); DPDP Rules r. 4", "M"],
  ["griev", "IN", 3, "3.1", yesQ, "A grievance channel is published, with a reply period of 90 days at most, and people can name someone to use their rights for them.", "DPDPA s. 13 and 14; DPDP Rules r. 14", "H"],
  ["kids", "IN", 12, "12.0", fl("children"), "For anyone under 18, a parent gives verifiable consent, and there is no tracking, behavioural monitoring or targeted advertising.", "DPDPA s. 9; DPDP Rules r. 10 to 12. Some uses are exempt", "H"],
  ["sdf", "IN", 16, "16.0", (q) => ["4", "5"].includes(q.vol) || (q.data || []).some((d) => IN.SENS.includes(d)), "The organisation has planned for being named a Significant Data Fiduciary: a Data Protection Officer in India, an independent auditor, and a yearly impact assessment and audit.", "DPDPA s. 10; DPDP Rules r. 13", "M"],
  ["certin", "IN", 9, "9.1", yesQ, "Cyber incidents can be reported to CERT-In within 6 hours, and system logs are kept for 180 days.", "CERT-In Directions of 28 April 2022", "H"],
  ["enc", "BR", 2, "2.0", yesQ, "The name and contact details of the encarregado are on the website in clear Portuguese.", "LGPD Art. 41(1); ANPD Resolution 18/2024", "H"],
  ["li", "BR", 1, "1.2", yesQ, "Each use of personal data is matched to one of the ten legal bases in the LGPD, which include credit protection, and not only to the GDPR's six.", "LGPD Art. 7 and 11", "M"],
  ["eca", "BR", 12, "12.1", fl("children"), "Online services that children are likely to use have age checks, parental tools and no profiling of children for advertising.", "ECA Digital, Law 15.211/2025, in force since 17 March 2026", "H"],
  ["sep", "KR", 1, "1.1", yesQ, "Consent is asked separately for each purpose, and optional items, marketing and sharing with others each have their own choice.", "PIPA Art. 17 and 22", "H"],
  ["agent", "KR", 16, "16.0", (q, F, c) => S.profile.juris.KR === "res", "An organisation without an office in Korea has checked whether it must appoint a domestic agent.", "PIPA Art. 31-2", "H"],
  ["kid14", "KR", 12, "12.0", fl("children"), "A legal guardian consents before data about a child under 14 is used.", "PIPA Art. 22-2", "H"],
  ["tpr", "JP", 17, "17.0", yesQ, "A record is kept each time data is given to, or received from, a third party.", "APPI Art. 29 and 30", "H"],
  ["abroad", "JP", 15, "15.1", fl("transfers"), "Before asking consent to send data abroad, people are told the country, its data protection system and the recipient's measures.", "APPI Art. 28", "H"],
  ["ctry", "CH", 2, "2.0", yesQ, "The privacy notice for people in Switzerland names each country that receives data and the safeguard used.", "FADP Art. 19(4)", "H"],
  ["rep", "CH", 16, "16.0", () => S.profile.juris.CH === "res", "An organisation outside Switzerland has checked whether it must appoint a representative there.", "FADP Art. 14", "M"],
  ["fine", "CH", 16, "16.1", yesQ, "Managers and staff know that fines under Swiss law are imposed on the responsible person, not only on the company.", "FADP Art. 60 to 64", "M"],
  ["jur", "ZA", 5, "5.0", yesQ, "Data about companies and other legal persons gets the same protection as data about individuals.", "POPIA s. 1 covers juristic persons", "M"],
  ["dm", "ZA", 13, "13.0", fl("marketing"), "People who are not customers are asked only once for consent to electronic marketing, in the prescribed form.", "POPIA s. 69", "H"],
  ["adm", "AU", 14, "14.0", fl("ai"), "The privacy policy explains which decisions are made by computer programs and what personal information they use.", "Privacy Act APP 1, as amended, from 10 December 2026", "H"],
  ["spam", "AU", 13, "13.0", fl("marketing"), "Commercial messages are sent only with consent, identify the sender and have a working unsubscribe.", "Spam Act 2003; Do Not Call Register Act 2006", "H"],
  ["indirect", "NZ", 2, "2.1", yesQ, "People are told when the organisation gets their data from someone else.", "Privacy Act 2020 IPP 3A, from 1 May 2026", "H"],
  ["dnc", "SG", 13, "13.0", fl("marketing"), "Singapore phone numbers are checked against the Do Not Call Registry before marketing calls or messages.", "PDPA Part 9", "H"],
  ["pol", "CO", 2, "2.0", yesQ, "The data policy (política de tratamiento) is published in Spanish and says how to send queries and claims.", "Law 1581 of 2012; Decree 1377 of 2013", "H"],
  ["qc", "CA", 10, "10.0", yesQ, "For people in Quebec, a privacy officer is named on the website, and an impact assessment is done before data leaves Quebec.", "Quebec private sector act, as amended by Law 25", "H"],
  ["ar", "SA AE QA BH OM KW", 2, "2.2", yesQ, "Customers can read the privacy notice and consent wording in Arabic, and the Arabic and English versions say the same.", "People must be able to understand the notice. Good practice for a bilingual market; check sector and consumer rules that ask for Arabic", "M"],
];
