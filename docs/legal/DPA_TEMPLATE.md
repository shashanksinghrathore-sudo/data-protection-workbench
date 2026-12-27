# Data processing agreement (template)

> Draft for intellect& legal review. Built to meet GDPR Art. 28 and the processor provisions of the Saudi PDPL (Art. 8), UAE PDPL (Art. 8), DIFC DPL, ADGM DPR 2021, Qatar PDPPL (Art. 13), Bahrain PDPL, Oman PDPL and Kuwait DPPR. Local counsel to confirm each country's additions.

**Parties.** [Client legal name] (the **Controller**) and [intellect& legal entity] (the **Processor**).

## 1. Subject, duration, nature and purpose
- **Subject:** hosting and operation of the intellect& Data Protection Workbench for the Controller's data protection compliance assessment.
- **Duration:** the term of the customer agreement, plus the return and deletion period in clause 10.
- **Nature:** storage, organisation, retrieval, export and deletion. Also, if clause 6 applies, automated reading of documents the Controller chooses.
- **Purpose:** to let the Controller record its processing, assess compliance gaps and track remediation.

## 2. Data and data subjects
| Category | Data subjects | Personal data |
|---|---|---|
| Assessment content (records of processing, ratings, DPIA, breach and transfer records) | The Controller's customers, employees, suppliers and others described in its records | Usually descriptions of categories of data, not the data itself. Breach records may describe incidents affecting individuals |
| Evidence files | As above | Whatever the uploaded policies, contracts and registers contain. The Controller should upload only what is needed |
| User accounts of the Controller's staff | Controller staff | Name, work email, role, sign-in times, IP address, actions taken |

Special category or sensitive data: [not expected / describe]. The Controller should not upload it unless it is necessary.

## 3. Instructions
The Processor processes personal data only on the Controller's documented instructions: this agreement, the customer agreement, and the Controller's use of the Workbench's features. The exception is processing required by law, which the Processor will tell the Controller about first unless the law forbids it. The Processor will tell the Controller if it believes an instruction breaks data protection law.

## 4. Confidentiality
Everyone at the Processor who can reach the data is bound by confidentiality. Access is limited to staff assigned to the Controller, and to platform administrators for support and security.

## 5. Security
The Processor keeps the technical and organisational measures in Annex 1 (based on `docs/SECURITY.md`) and may improve them, but not reduce their overall level.

## 6. Location and transfers
- **Location:** client data is stored and processed only in [country], on the [country] deployment.
- **AI document reading:** this is the only feature that sends data outside that country, and it is **off** unless the Controller gives written authorisation (see `AI_AUTHORISATION.md`). When switched on, document text the Controller's users choose to read is sent to the AI provider in Annex 2. The Processor has completed a transfer assessment under [Saudi PDPL Art. 29 and the Transfer Regulation / UAE PDPL Art. 22-23 / other applicable rule], and the [SCCs or other transfer tool] apply.
- **Oman:** the Workbench's AI reading stays off.

## 7. Sub-processors
- **Authorisation:** the Controller authorises the sub-processors in Annex 2.
- **Changes:** the Processor gives [30] days' notice of any new sub-processor. The Controller may object on reasonable data protection grounds. If the parties cannot agree, the Controller may end the affected service.
- **Terms:** each sub-processor is bound by terms at least as protective as these. The Processor stays responsible for each sub-processor.

## 8. Assistance
The Processor helps the Controller, taking into account the nature of the processing:
- **Data subject requests:** for example, by exporting or deleting records through the Workbench.
- **Security, DPIAs and consultation with regulators.**
- **Breach notification:** see clause 9.

## 9. Personal data breaches
- **Notice:** the Processor tells the Controller **without undue delay and in any case within 24 hours** of becoming aware of a breach affecting the Controller's data. This lets the Controller meet the 24-hour (Kuwait) and 72-hour regulator deadlines.
- **Content:** the notice gives what is known: the nature of the breach, the data and people affected, the likely consequences, the measures taken, and a contact point. It is updated as more is learned.
- **Procedure:** see `INCIDENT_RESPONSE.md`.

## 10. Return and deletion
- **At the end:** at the Controller's choice, the Processor returns all the Controller's data and then deletes it, or deletes it.
  - **Return** is an export ZIP of every record and decrypted evidence file.
  - **Deletion** permanently removes the organisation's records and evidence files.
- **Timing and evidence:** deletion happens within [30] days of the end, unless law requires retention. The Processor gives a deletion certificate.
- **Backups:** these expire within [35] days under `RETENTION_SCHEDULE.md`.

## 11. Audits
- **Evidence:** the Processor makes available the information needed to show compliance. This includes [ISO/IEC 27001 certificate / independent penetration test summary / security pack].
- **Inspections:** the Processor allows audits by the Controller or its auditor, on [30] days' notice, at most once a year unless there has been a breach or a regulator requires it.
- **Regulators:** where the Controller is regulated (for example by SAMA), the Processor supports the regulator's access rights.

## 12. Liability and precedence
Liability is as set out in the customer agreement. If this agreement conflicts with the customer agreement on data protection, this agreement prevails.

**Annex 1:** security measures. **Annex 2:** sub-processors (from `SUBPROCESSORS.md`). **Annex 3:** transfer terms, if AI reading is switched on.
