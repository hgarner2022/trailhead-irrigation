// The calendar the standalone Schedule prototype stories (Admin/Schedule prototype, Wednesday Nov 18 2026: Ryan Garner and Hannah Garner, the week of Nov 16) are drawn on. It is a frozen copy of what the walkthrough's calendar was
// before the office and the team app became one sample world (Dec 3 2026, `src/lib/admin/fixtures/world.ts`), so those scheduler stories keep their own dates and people. The walkthrough's Schedule reads the one world, never this.
import type { ProtoWorld } from "./schedule-prototype-model"

export const STANDALONE_WORLD = {
  "today": "2026-11-18",
  "now": {"day":"2026-11-18","minutes":620},
  "people": [
    {"id":"person_ryan","name":"Ryan Garner","initials":"RG","role":"admin","truck":"Ryan Garner","workingDays":["mon","tue","wed","thu","fri"],"capacityByKind":{"turn-on":6,"inspection":6,"blowout":10,"repair":4,"other":4},"hoursStart":"08:00","hoursEnd":"17:00"},
    {"id":"person_hannah","name":"Hannah Garner","initials":"HG","role":"admin","truck":"Hannah Garner","workingDays":["mon","tue","wed","thu","fri"],"capacityByKind":{"turn-on":6,"inspection":6,"blowout":10,"repair":4,"other":4},"hoursStart":"08:00","hoursEnd":"17:00"}
  ],
  "visits": [
    {"id":"g-dana","day":"2026-11-16","personId":"person_ryan","start":480,"minutes":30,"title":"Cedar Way","name":"Dana","kind":"blowout","town":"Erie","service":"Fall blowout","done":true},
    {"id":"g-ana","day":"2026-11-16","personId":"person_ryan","start":null,"minutes":60,"title":"Laurel St","name":"Ana","kind":"repair","town":"Louisville","service":"Repair"},
    {"id":"g-priya","day":"2026-11-16","personId":"person_hannah","start":540,"minutes":60,"title":"Elm Dr","name":"Priya","kind":"repair","town":"Lafayette","service":"Repair","done":true},
    {"id":"g-lena","day":"2026-11-17","personId":"person_ryan","start":600,"minutes":120,"title":"Oak Ct","name":"Lena","kind":"repair","town":"Lafayette","service":"Repair","done":true},
    {"id":"g-greg","day":"2026-11-17","personId":"person_hannah","start":510,"minutes":30,"title":"Birch Ln","name":"Greg","kind":"blowout","town":"Erie","service":"Fall blowout","done":true},
    {"id":"g-reese","day":"2026-11-17","personId":"person_hannah","start":780,"minutes":30,"title":"Shadow Ln","name":"Reese","kind":"blowout","town":"Firestone","service":"Fall blowout","done":true},
    {"id":"g-sam","day":"2026-11-18","personId":"person_ryan","start":540,"minutes":60,"title":"Aspen Dr","name":"Sam","kind":"repair","town":"Firestone","service":"Repair"},
    {"id":"w-owen","day":"2026-11-18","personId":"person_ryan","start":570,"minutes":60,"title":"Birch Ln","name":"Greg","kind":"repair","town":"Erie","service":"Repair"},
    {"id":"w-ravi","day":"2026-11-18","personId":"person_hannah","start":480,"minutes":30,"title":"Willow Dr","name":"Ravi","kind":"blowout","town":"Firestone","service":"Fall blowout"},
    {"id":"w-beth","day":"2026-11-18","personId":"person_hannah","start":600,"minutes":120,"title":"Pine St","name":"Joe","kind":"repair","town":"Louisville","service":"Repair","waiting":true},
    {"id":"w-joe","day":"2026-11-18","personId":"person_hannah","start":840,"minutes":60,"title":"Pine St","name":"Joe","kind":"repair","town":"Louisville","service":"Repair"},
    {"id":"w-lena","day":"2026-11-19","personId":"person_ryan","start":510,"minutes":60,"title":"Elm Dr","name":"Priya","kind":"repair","town":"Lafayette","service":"Repair"},
    {"id":"w-greg","day":"2026-11-19","personId":"person_ryan","start":600,"minutes":30,"title":"Birch Ln","name":"Greg","kind":"blowout","town":"Erie","service":"Fall blowout"},
    {"id":"w-priya","day":"2026-11-19","personId":"person_hannah","start":540,"minutes":60,"title":"Aspen Dr","name":"Sam","kind":"repair","town":"Firestone","service":"Repair"},
    {"id":"w-ana","day":"2026-11-19","personId":"person_hannah","start":null,"minutes":60,"title":"Laurel St","name":"Ana","kind":"repair","town":"Louisville","service":"Repair"},
    {"id":"w-sam","day":"2026-11-20","personId":"person_ryan","start":480,"minutes":30,"title":"Aspen Dr","name":"Sam","kind":"blowout","town":"Firestone","service":"Fall blowout"},
    {"id":"w-owen2","day":"2026-11-20","personId":"person_ryan","start":660,"minutes":60,"title":"Birch Ln","name":"Greg","kind":"repair","town":"Erie","service":"Repair"},
    {"id":"w-joe2","day":"2026-11-20","personId":"person_hannah","start":540,"minutes":60,"title":"Pine St","name":"Joe","kind":"repair","town":"Louisville","service":"Repair"},
    {"id":"pass-2027","day":"2027-05-03","personId":"person_ryan","start":null,"minutes":60,"title":"Briggs St","name":"Andrea","kind":"turn-on","town":"Erie","service":"Spring turn-on"},
    {"id":"dale-pass-2027","day":"2027-05-03","personId":"person_ryan","start":null,"minutes":60,"title":"Main St","name":"Dale","kind":"turn-on","town":"Lafayette","service":"Spring turn-on"}
  ],
  "meta": {
    "g-dana": {"customer":"Dana Cho","phone":"(970) 555-0171","email":"dana.cho@example.com","lat":40.052,"lng":-105.052},
    "g-ana": {"customer":"Ana Ruiz","phone":"(970) 555-0138","email":"ana.ruiz@example.com","lat":39.967,"lng":-105.146},
    "g-priya": {"customer":"Priya Shah","phone":"(970) 555-0167","email":"priya.shah@example.com","lat":40.01,"lng":-105.075},
    "g-lena": {"customer":"Lena Park","phone":"(970) 555-0127","email":"lena.park@example.com","lat":39.981,"lng":-105.084},
    "g-greg": {"customer":"Greg Olsen","phone":"(970) 555-0123","email":"greg.olsen@example.com","lat":40.035,"lng":-105.06},
    "g-reese": {"customer":"Reese Holloway","phone":"(970) 555-0152","email":"reese.holloway@example.com","lat":40.113,"lng":-104.939},
    "g-sam": {"customer":"Sam Ortiz","phone":"(970) 555-0119","email":"sam.ortiz@example.com","lat":40.11,"lng":-104.918},
    "w-owen": {"customer":"Greg Olsen","phone":"(970) 555-0123","email":"greg.olsen@example.com","lat":40.035,"lng":-105.06},
    "w-ravi": {"customer":"Ravi Shah","phone":"(970) 555-0192","email":"ravi.shah@example.com","lat":40.124,"lng":-104.927},
    "w-beth": {"customer":"Joe Alvarez","phone":"(970) 555-0113","email":"joe.alvarez@example.com","lat":39.997,"lng":-105.117},
    "w-joe": {"customer":"Joe Alvarez","phone":"(970) 555-0113","email":"joe.alvarez@example.com","lat":39.997,"lng":-105.117},
    "w-lena": {"customer":"Priya Shah","phone":"(970) 555-0167","email":"priya.shah@example.com","lat":40.01,"lng":-105.075},
    "w-greg": {"customer":"Greg Olsen","phone":"(970) 555-0123","email":"greg.olsen@example.com","lat":40.035,"lng":-105.06},
    "w-priya": {"customer":"Sam Ortiz","phone":"(970) 555-0119","email":"sam.ortiz@example.com","lat":40.11,"lng":-104.918},
    "w-ana": {"customer":"Ana Ruiz","phone":"(970) 555-0138","email":"ana.ruiz@example.com","lat":39.967,"lng":-105.146},
    "w-sam": {"customer":"Sam Ortiz","phone":"(970) 555-0119","email":"sam.ortiz@example.com","lat":40.11,"lng":-104.918},
    "w-owen2": {"customer":"Greg Olsen","phone":"(970) 555-0123","email":"greg.olsen@example.com","lat":40.035,"lng":-105.06},
    "w-joe2": {"customer":"Joe Alvarez","phone":"(970) 555-0113","email":"joe.alvarez@example.com","lat":39.997,"lng":-105.117},
    "andrea-repair": {"customer":"Andrea Dalton","phone":"(970) 555-0123","email":"andrea.dalton@example.com","lat":40.06,"lng":-105.051},
    "pass-2027": {"customer":"Andrea Dalton","phone":"(970) 555-0123","email":"andrea.dalton@example.com","lat":40.06,"lng":-105.051},
    "pass-2026": {"customer":"Andrea Dalton","phone":"(970) 555-0123","email":"andrea.dalton@example.com","lat":40.06,"lng":-105.051},
    "marcus-repair": {"customer":"Marcus Bell","phone":"(970) 555-0188","email":"marcus.bell@example.com","lat":40.153,"lng":-105.091},
    "dale-pass-2027": {"customer":"Dale Whitaker","phone":"(970) 555-0140","email":"dale.whitaker@example.com","lat":40.012,"lng":-105.085},
    "dale-pass-2026": {"customer":"Dale Whitaker","phone":"(970) 555-0140","email":"dale.whitaker@example.com","lat":40.012,"lng":-105.085},
    "g-joe": {"customer":"Joe Alvarez","phone":"(970) 555-0113","email":"joe.alvarez@example.com","lat":39.997,"lng":-105.117},
    "g-lena-lights": {"customer":"Lena Park","phone":"(970) 555-0127","email":"lena.park@example.com","lat":39.981,"lng":-105.084},
    "hal-turn-on": {"customer":"Hal Reed","phone":"(970) 555-0123","email":"hal.reed@example.com","lat":40.056,"lng":-105.031},
    "ivy-repair": {"customer":"Ivy Lund","phone":"(970) 555-0123","email":"ivy.lund@example.com","lat":39.979,"lng":-105.14},
    "gus-blowout": {"customer":"Gus Pratt","phone":"(970) 555-0123","email":"gus.pratt@example.com","lat":40.003,"lng":-105.091},
    "qj-0005": {"customer":"Nora Quinn","phone":"(970) 555-0148","email":"nora.quinn@example.com","lat":39.976,"lng":-105.125}
  },
  "unscheduled": [
    {"id":"andrea-repair","customer":"Andrea Dalton","town":"Erie","service":"Repair","length":"2 h","minutes":120,"kind":"repair","street":"Briggs St","addedOn":"2026-11-18","phone":"(970) 555-0123","email":"andrea.dalton@example.com","lat":40.06,"lng":-105.051},
    {"id":"g-lena-lights","customer":"Lena Park","town":"Lafayette","service":"Christmas lights","length":"2 h","minutes":120,"kind":"other","street":"Oak Ct","addedOn":"2026-11-12","phone":"(970) 555-0127","email":"lena.park@example.com","lat":39.981,"lng":-105.084},
    {"id":"qj-0005","customer":"Nora Quinn","town":"Louisville","service":"Christmas lights","length":"2 h","minutes":120,"kind":"other","street":"Elk Ct","addedOn":"2026-11-12","phone":"(970) 555-0148","email":"nora.quinn@example.com","lat":39.976,"lng":-105.125}
  ],
  "timeOff": [
    {"id":"off-hannah-1","personId":"person_hannah","day":"2026-11-20","start":720,"end":840},
    {"id":"off-ryan-1","personId":"person_ryan","day":"2026-11-30","start":null,"end":null}
  ],
  "was": {
    "w-greg": {"day":"2026-11-19","personId":"person_ryan","start":540,"minutes":30},
    "w-owen2": {"day":"2026-11-19","personId":"person_ryan","start":780,"minutes":60}
  }
} as unknown as ProtoWorld
