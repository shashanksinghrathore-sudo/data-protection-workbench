"""Adds article references by law area for more countries. 'read' = checked against the law text; the rest carry a warning in step 1.3."""
import json
P='web/methodology.json'; m=json.load(open(P,encoding='utf8'))
C={
'CN':('PIPL Art. ',{1:'13-16, 23, 25',2:'7, 17, 18, 30',3:'44-50',4:'20, 21, 59',5:'5, 6',6:'19, 47',7:'8, 46',8:'9, 51',9:'57',10:'55, 56',11:'28-30, 32',12:'31',14:'24',15:'36, 38-43',16:'52-54, 58'}),
'PH':('DPA s. ',{1:'11, 12',2:'16, 34',3:'16-18',4:'14',5:'11',6:'11',7:'11, 16',8:'20',9:'20, 30',11:'13',16:'21'}),
'TW':('PDPA Art. ',{1:'7, 19, 20',2:'8, 9',3:'3, 10, 13, 14',4:'4',5:'5, 20',6:'11',7:'11',8:'20-1',9:'12',11:'6',13:'20',15:'21'}),
'TH':('PDPA s. ',{1:'19, 24, 27',2:'23, 25',3:'30-34, 36',4:'40',5:'21, 22',6:'37',7:'35, 36',8:'37',9:'37',11:'26',12:'20',13:'32',15:'28, 29',16:'41, 42',17:'39'}),
'KE':('DPA s. ',{1:'30, 32',2:'28, 29',3:'26, 27, 34, 36, 38, 40',4:'42',5:'25',6:'39',7:'25, 40',8:'41, 42',9:'43',10:'31',11:'44-47',12:'33',13:'37',14:'35',15:'48-50',16:'24',18:'18-21'}),
'MX':('LFPDPPP Art. ',{1:'6, 7, 9',2:'14-17',3:'21-34',5:'11, 12',6:'10, 24',7:'10, 23',8:'18, 20',9:'19',11:'8',15:'35, 36',16:'13, 29'}),
'AR':('Law 25.326 Art. ',{1:'4, 5, 11',2:'6',3:'14-17, 19',4:'25',5:'4',6:'4',7:'4, 16',8:'9, 10',11:'7, 8',13:'27',14:'20',15:'12',18:'21, 24'}),
'UY':('Law 18.331 Art. ',{1:'9, 17',2:'13',3:'14, 15',4:'30',5:'7, 8',6:'8',7:'7, 15',8:'10, 11',11:'18, 18-BIS, 19',13:'21',14:'16',15:'23',16:'12',18:'6, 28, 29'}),
'EG':('PDPL Art. ',{1:'2, 6',2:'2, 3',3:'2, 10',4:'5',5:'3',6:'3, 4',7:'3, 4',8:'4, 5, 13',9:'7',11:'12, 13',12:'12',13:'17, 18',15:'14-16',16:'8, 9',17:'4, 5',18:'26, 27'}),
'ID':('PDP Law Art. ',{1:'20-24',2:'5, 21',3:'5-14, 30, 32, 40-45',4:'18, 51, 52',5:'16, 27, 28',6:'42-44',7:'29, 30',8:'35, 36, 38, 39',9:'46',10:'34',11:'4, 34',12:'25',14:'10',15:'55, 56',16:'37, 47, 53, 54',17:'31'}),
'PE':('Law 29733 Art. ',{1:'5, 13, 14',2:'18',3:'18-24',4:'30',5:'6, 7',6:'8, 28',7:'8, 20',8:'9, 16, 17',11:'13',14:'23',15:'11, 15',16:'28',18:'29, 34'}),
'CA':('PIPEDA ',{1:'s. 5-7; Sched. 1 cl. 4.3',2:'Sched. 1 cl. 4.2, 4.8',3:'s. 8, 9; Sched. 1 cl. 4.9, 4.10',4:'Sched. 1 cl. 4.1',5:'Sched. 1 cl. 4.4',6:'Sched. 1 cl. 4.5',7:'Sched. 1 cl. 4.6',8:'Sched. 1 cl. 4.7',9:'s. 10.1-10.3',15:'Sched. 1 cl. 4.1',16:'Sched. 1 cl. 4.1'}),
'HK':('PDPO ',{1:'Sched. 1, DPP 1, 3',2:'Sched. 1, DPP 1, 5',3:'s. 18-25',4:'s. 65; Sched. 1, DPP 2, 4',5:'Sched. 1, DPP 1',6:'s. 26; Sched. 1, DPP 2',7:'s. 22, 23; Sched. 1, DPP 2',8:'Sched. 1, DPP 4',13:'s. 35A-35M',17:'s. 27'}),
'MY':('PDPA s. ',{1:'6, 8',2:'7',3:'12, 30-38',4:'9',5:'6',6:'10',7:'11, 34',8:'9',9:'12B',11:'40',13:'43',15:'129',16:'12A',17:'44',18:'14-16'}),
}
READ={'CN','PH','TW','TH','KE','MX','AR','UY','EG','ID','PE'}
for j,(p,d) in C.items():
    for a in m['areas']:
        if a['n'] in d:
            a.setdefault('cite',{})[j]='; '.join(x if (i and not p.endswith(('. ',))) else p+x for i,x in enumerate(d[a['n']].split('; ')))
m['citeNote']={'CA':'Canada: written from general knowledge of the Act, not read for this tool. Quebec, British Columbia and Alberta have their own laws. Check each reference against the official text.','HK':'Hong Kong: written from general knowledge of the Ordinance, not read for this tool. Check each reference against the official text. Section 33 on transfers is not in force, and breach notice is voluntary.','MY':'Malaysia: written from general knowledge of the Act as amended in 2024, not read for this tool. Check each reference against the official text.',
'TW':'Taiwan: the text was amended in November 2025. Confirm which amended articles have started.','MX':'Mexico: the 2025 law applies. Check its regulations for processor duties.','PH':'Philippines: the rules on breach notice, registration and impact assessments are in the Implementing Rules and the Commission circulars.','EG':'Egypt: the 2025 Executive Regulations add detail on licences, officers and breach notice.','UY':'Uruguay: Law 19.670, Articles 37 to 40, adds breach notice and the data protection officer. Check them in that law.','PE':'Peru: the 2025 Regulation adds breach notice, the officer and impact assessments. Check them in that text.'}
json.dump(m,open(P,'w',encoding='utf8'),ensure_ascii=False,indent=0)
