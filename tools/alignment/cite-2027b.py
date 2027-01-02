"""Second set of article references and UAE rules (January 2027). See cite-2027.py for the method.
Read: Türkiye (KVKK's English text with the 2024 changes), Morocco (CNDP's French text), Lebanon (English gazette text), the UAE Central Bank's
Consumer Protection Regulation. ADGM: sections 4-30 from ADGM's 2020 draft, matched with the section numbers in ADGM's own guidance;
sections 32-44 follow from the one section added before them (31, cessation of processing). Israel: a text older than Amendment 13."""
import json
P='web/methodology.json'; m=json.load(open(P,encoding='utf8'))
C={
'TR':('Law 6698 Art. ',{1:'5',2:'10',3:'11, 13, 14',4:'12',5:'4',6:'4, 7',7:'4, 11',8:'12',9:'12',11:'6',14:'11',15:'9',18:'16'}),
'MA':('Law 09-08 Art. ',{1:'4',2:'5, 6',3:'7-9',4:'23, 26',5:'3',6:'3',7:'3, 8',8:'23-26',11:'12, 21, 24',13:'9, 10',14:'11',15:'43, 44',18:'12-21'}),
'LB':('Law 81/2018 Art. ',{1:'87, 91, 92',2:'88, 89',3:'86, 92, 99-102',5:'87',6:'90',7:'87, 101',8:'93',11:'91, 97',13:'92',14:'86',15:'96',18:'94-98'}),
'IL':('Privacy Protection Law s. ',{1:'1, 2, 11',2:'11',3:'13, 13A, 14, 15',4:'17, 17A',5:'2, 8',7:'14',8:'16, 17, 17B',13:'17C-17F',18:'8-10'}),
'ADGM':('ADGM DPR 2021 s. ',{1:'5, 6',2:'10-12',3:'10, 13-19',4:'26, 27',5:'4',6:'4, 15',7:'4, 14',8:'30',9:'32, 33',10:'34',11:'7',13:'19',14:'20',15:'40-44',16:'22, 23, 35-37',17:'28',18:'24'}),
}
for j,(p,d) in C.items():
    for a in m['areas']:
        if a['n'] in d: a.setdefault('cite',{})[j]=p+d[a['n']]
m['citeNote'].update({'TR':'Türkiye: the text gives no number of hours for breach notice. The 72 hours come from a Board decision, and the duty to keep an inventory from the registry by-law. Check both.',
'MA':'Morocco: the law has no article on breach notice, impact assessments or a data protection officer. Check the CNDP decisions.',
'LB':'Lebanon: the law has no article on breach notice, impact assessments, a data protection officer or transfers, apart from the declaration.',
'IL':'Israel: written from a text older than Amendment 13, in force since 14 August 2025, which changes the notice, registration and officer rules. Check each section against the current Hebrew text.',
'AE':'UAE: the federal law does not cover health data, or banking and credit data, that has its own legislation, nor companies in free zones with their own data protection law (Art. 2(2)). Banks and health providers should confirm which rule comes first. The Executive Regulations are not issued yet.',
'ADGM':'ADGM: sections 32 to 44 were worked out from ADGM guidance, not read in the enacted text. Check them before use.'})
json.dump(m,open(P,'w',encoding='utf8'),ensure_ascii=False,indent=0)
P='web/obligations.json'; o=json.load(open(P,encoding='utf8')); I=o['instruments']
tel=next(i for i in I if i['id']=='SA-TEL'); tel['applies']['orSector']=['TEL']; tel['why']['any']='The entity is in the telecom sector or provides telecom or internet services.'
new=[
{"id":"AE-CPR","j":"AE","tier":2,"name":"CBUAE Consumer Protection Regulation and Standards (data protection: Art. 6)","ref":"Central Bank Circular 8/2020, Art. 6.1","url":"https://www.centralbank.ae/media/vi1klb11/consumer-protection-regulation_0.pdf","applies":{"sector":["FIN"],"onshore":True},"why":{"any":"Binds institutions licensed by the Central Bank. It asks for a data protection function, retention rules, express consent, access monitoring, and notice of significant breaches to the Central Bank. It does not bind firms licensed only in the DIFC or ADGM: confirm the licence."}},
{"id":"AE-TMK","j":"AE","tier":2,"name":"Telemarketing rules: Cabinet Resolutions 56 and 57 of 2024","ref":"In force since 27 August 2024","url":"https://uaelegislation.gov.ae/en/legislations/2519","applies":{"flag":"marketing"},"why":{"any":"The entity markets to people in the UAE. Marketing calls need prior approval, a check of the Do Not Call Registry and set hours. Written from law-firm summaries: confirm in the official text whether calls are made."}},
{"id":"AE-KID","j":"AE","tier":2,"name":"Federal Decree-Law No. 26 of 2025 on Child Digital Safety","ref":"In force since 1 January 2026, with one year to comply","url":"https://uaelegislation.gov.ae/en/legislations/3912","applies":{"flag":"children","acts":["platform","app","telco","game","social"]},"why":{"any":"The entity runs a digital platform, app or internet service that children use. Data of children under 13 needs documented consent from a parent. Written from law-firm summaries: confirm in the official text and the Cabinet resolutions."}},
{"id":"AE-TDRA","j":"AE","tier":2,"name":"TDRA Consumer Protection Regulations (subscriber privacy)","ref":"Issued under Federal Law by Decree No. 3 of 2003; version to be confirmed","url":"https://tdra.gov.ae/","applies":{"sector":["TEL"]},"why":{"any":"The entity is in the telecom sector. Licensees must stop unauthorised use or disclosure of subscriber information and limit who can see it. Written from legal commentary: confirm the current version with TDRA."}},
{"id":"RU-152","j":"RU","tier":1,"name":"Federal Law No. 152-FZ on Personal Data","ref":"27 July 2006, as amended","url":"http://pravo.gov.ru/","why":{"any":"Russia's general data protection law. It is not in the Atlas yet. Written from legal commentary: a local lawyer must confirm every point."}},
]
ids={i['id'] for i in I}
for n in new:
    if n['id'] in ids: I[[i['id'] for i in I].index(n['id'])]=n
    else: I.append(n)
json.dump(o,open(P,'w',encoding='utf8'),ensure_ascii=False,indent=0)
