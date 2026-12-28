# The Workbench against the market

28 December 2026, for release 0.3. This updates [MARKET_SCAN.md](MARKET_SCAN.md), which was written before that release.

**How far to trust it.** Competitor features come from vendors' own pages, read this week, without demos. Workbench facts come from the code. "Not found" means the pages read did not mention it, not that it is absent.

## Conclusion

The Workbench is strongest at a **consultant-led assessment across several countries**. It is weakest at **keeping a client compliant afterwards**, which is where the market is heading.

The closest threat is **Waqi** in Saudi Arabia, not OneTrust. It publishes prices, is hosted in Jeddah, works in Arabic, and covers PDPL, NCA and SAMA in far more detail. **Dastra** in Europe already sells the consultancy model we thought was open.

## Side by side

✔ yes · ◐ partly · ✘ no · ? not found

| Capability | Workbench 0.3 | OneTrust | TrustArc | Securiti | Dastra | Waqi (KSA) |
|---|---|---|---|---|---|---|
| Guided assessment to a prioritised roadmap | ✔ | ✔ | ✔ | ◐ | ✔ | ◐ |
| Several GCC countries' privacy laws | ✔ all six, by article | ◐ Saudi page | ? | ◐ four countries' pages | ✘ EU focus | ✘ Saudi only |
| Depth of NCA and SAMA controls | ◐ ECC in 18 grouped requirements | ? | ? | ◐ | ✘ | ✔ claims 232 ECC controls |
| Regulator self-assessment answer packs | ◐ SDAIA questions missing | ? | ? | ? | ? | ? |
| Evidence required before "Compliant" | ✘ optional | ? | ◐ suggests evidence | ? | ◐ collects it | ✔ |
| Evidence requests, reminders and expiry | ✘ | ? | ? | ? | ◐ reminders | ✔ link, no account |
| AI that does the work | ◐ reads documents | ✔ agents | ✔ agents | ✔ | ✔ agents | ✔ drafts, a person confirms |
| Data subject requests and consent | ✘ | ✔ | ✔ | ✔ | ✔ | ✔ |
| Finds personal data in client systems | ✘ | ✔ | ◐ | ✔ strongest | ◐ | ✘ websites only |
| Connections to other systems | ✘ | ✔ | ✔ | ✔ | ✔ | ◐ |
| AI governance | ◐ register and screening | ✔ live AI inventory | ✔ | ✔ | ✔ module | ? |
| Many clients under one consultancy | ✔ | ? | ? | ? | ✔ partner portal | ◐ a workspace each |
| In-country hosting | ◐ designed for it, none live | ? | ? | ? | EU only | ✔ Jeddah |
| Arabic | ◐ machine draft, PDFs in English | ? | ? | ◐ | ✘ | ✔ including PDFs |
| Law changes flagged on past assessments | ✔ run by hand | ? | ◐ tracks changes | ◐ | ◐ updates | ? |
| Named legal approval of each entry | ◐ built, none approved | ? | ? | ? | ? | ? |
| Public prices | ✘ | ✘ | ✘ | ✘ | ◐ plans | ✔ from SAR 799 a month |
| Customers and track record | ✘ | ✔ | ✔ | ✔ | ✔ claims 19,000 users | ◐ |

## Where the Workbench is ahead
1. **Six GCC countries plus the EU, UK and India, by article, in one assessment.** None of the pages read showed this. It suits a group operating across the Gulf.
2. **One line from the law to the closed action:** article, rating, gap, recommendation, initiative, tracked action.
3. **Breach deadlines for every country in scope,** on one clock.
4. **Law changes flagged on existing assessments and actions.**
5. **A consulting method** with D1, D2 and D3 deliverables. Dastra has the client portal, but for European law.

## Gaps
| # | Gap | Why it matters | Severity |
|---|---|---|---|
| 1 | No legal approval of the content | Every advantage above depends on it being right | Critical |
| 2 | Not live anywhere: no hosting, no penetration test, no certificate | Cannot be sold to a bank or government body | Critical |
| 3 | "Compliant" can be chosen with no evidence | An auditor will not accept it, and Waqi sells against exactly this | High |
| 4 | NCA and SAMA are grouped, not control by control | A Saudi bank must answer each control | High |
| 5 | Nobody is chased: no evidence requests, reminders or expiry | Chasing people is most of the work in an assessment | High |
| 6 | SDAIA's real questions are missing | The main selling point is unproven | High |
| 7 | AI only reads documents | Competitors' AI drafts records and assessments for approval | Medium |
| 8 | No connections to client systems | Inventories are typed or uploaded | Medium |
| 9 | No data subject requests or consent | Clients need a second product | Medium |
| 10 | Arabic is unreviewed and PDFs are English only | Government buyers | Medium |
| 11 | No public price | An easy win over the large vendors | Low |

## Improvement plan

**Now: make it credible**
1. Legal approval, starting with Saudi Arabia, the UAE and Oman.
2. SDAIA's real questions, from someone with portal access.
3. **Evidence rule:** "Compliant" needs a file or link, or a consultant's recorded reason. Ratings without either show as "claimed".
4. Host one Saudi deployment and commission a penetration test.

**Next: match the local competitor**

5. **Evidence requests:** send a control owner a secure link with no account, remind them, and ask again before evidence expires. Needs email.
6. **Full control lists** for NCA ECC and SAMA CSF, mapped so one answer counts in each. Check the NCA and SAMA terms on reuse first.
7. Arabic PDFs, and a legal translator's review.
8. **AI drafting:** RoPA entries, DPIAs and policies as drafts that a person accepts, using in-country AI where the law needs it.

**Later: extend the lead**

9. Microsoft 365 connection to pre-fill systems and access evidence.
10. Benchmarks across clients, anonymised and with their consent.
11. Partner version for law firms and consultancies in the Gulf.
12. Published prices.

**Do not build** a consent banner, a data subject request portal or a data discovery engine. Established products do these well. Import their reports as evidence instead.

## Position to take
"One assessment for every Gulf country you operate in, approved by a named lawyer, delivered by consultants."

Avoid competing with Waqi for single-company Saudi clients on price or website scanning.

## Watch
- **SDAIA's draft amendments.** Consultation closed on 5 November 2026. The draft would require personal data to be stored in the Kingdom. No adoption was found. If adopted, in-Kingdom hosting becomes a condition of sale.
- **AI agents** are now standard in OneTrust, TrustArc and Dastra announcements.

## Corrections to the earlier scan
- It said few platforms serve consultancies running many clients. **Dastra does,** with client spaces, reusable templates and branded reports.
- It said local vendors offer little beyond one country's checklists. **Waqi is much deeper than that** on Saudi rules, and was missed.
- It said no competitor matches SDAIA's self-assessment. That was "none found", not proof. Waqi and Sahl both claim SDAIA alignment; ask them in a demo.

## Before relying on this
Book demos of Waqi, Dastra and OneTrust, using the same sample client for each. Ask about SDAIA questions, hosting contracts, Arabic PDFs and price.

## Sources
- Waqi: [PDPL software](https://waqi.ai/learn/pdpl-compliance-software), [KSA compliance software](https://waqi.ai/blog/best-compliance-software-ksa-2026), [pricing](https://waqi.ai/pricing)
- Dastra: [external DPOs and firms](https://www.dastra.eu/en/external-dpo), [plans](https://dastra.eu/en/pricing)
- OneTrust: [Fall '26 release](https://www.onetrust.com/news/onetrusts-fall-26-release-brings-continuous-governance-into-enterprise-workflows/), [Winter '26](https://www.onetrust.com/blog/evolving-privacy-programs-with-ai-whats-new-in-the-onetrust-winter-26-release/), [Saudi PDPL](https://www.onetrust.com/solutions/saudi-arabia-pdpl-compliance/)
- TrustArc: [company pages](https://trustarc.com/company/), [AI Lookup](https://trustarc.com/press/smarter-privacy-workflows-ai-lookup-assistance-global-compliance-solutions/) (read through search summaries; the site blocked direct reading)
- Securiti: [Saudi PDPL in 2026](https://securiti.ai/blog/ksa-pdpl-what-organizations-need-to-know/), [Middle East](https://securiti.ai/whitepapers/middle-east-data-governance/), [Bahrain](https://securiti.ai/solutions/bahrain-pdpl/), [NDMO](https://securiti.ai/solutions/ndmo-national-data-management-office-saudi-arabia/)
- Others: [Pyxos](https://pyxos.ai/ksa), [Sahl comparison](https://getsahl.io/blog-top-ksa-pdpl-compliance-software-platforms-2026/)
- SDAIA draft: [Clyde & Co](https://www.clydeco.com/en/insights/2026/10/sdaia-publishes-draft-amendments-to-the-pdpl)
