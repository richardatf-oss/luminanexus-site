// Derived from pinned MIT-licensed IvritCode and QuantumEtzChaim repositories. See scripts/generate-gate-comparison.mjs.
export const GATE_COMPARISON_SNAPSHOT = {
  "schema": "lumina-gate-comparison-0.1",
  "alphabet": "אבגדהוזחטיכלמנסעפצקרשת",
  "ivrit": {
    "commit": "118fa8e14fe6d8a96426c345a7f08368979dc11c",
    "engine": "1.0.0",
    "registryChecksum": "fnv1a32-b46cc470",
    "registrySha256": "2575f4dfd5380e3c42ec3388a97371d4a90d015fe2f34209105acd483f1e3375",
    "method": "Seeded classical VM summary trace; analyzeGates directed, non-circular, distinct adjacent executed letters; separate runs never concatenated."
  },
  "qec": {
    "commit": "d278ff99789797336fce2b76ac17f7e764391920",
    "profile": "qec-gate-rules-0.1",
    "profileSha256": "52292d9dc2533cab5d841002b74cc296e1c90036352f499c9aa8b91646695a56",
    "defaultRule": {
      "status": "reserved",
      "executable": false,
      "reason": "No Gate becomes executable until its directional rule and technical basis are explicitly reviewed."
    },
    "explicitDirections": {
      "א→ו": {
        "status": "approved",
        "executable": true,
        "composition": "crossing",
        "evidence": {
          "programId": "or-seed-09",
          "gateIndex": 0
        }
      },
      "ו→א": {
        "status": "reserved",
        "executable": false,
        "composition": null,
        "evidence": null
      },
      "א→ח": {
        "status": "approved",
        "executable": true,
        "composition": "crossing",
        "evidence": {
          "programId": "echad-seed-11",
          "gateIndex": 0
        }
      },
      "ח→א": {
        "status": "reserved",
        "executable": false,
        "composition": null,
        "evidence": null
      },
      "א→מ": {
        "status": "approved",
        "executable": true,
        "composition": "continuation",
        "evidence": {
          "programId": "emet-seed-07",
          "gateIndex": 0
        }
      },
      "מ→א": {
        "status": "reserved",
        "executable": false,
        "composition": null,
        "evidence": null
      },
      "א→ר": {
        "status": "reserved",
        "executable": false,
        "composition": null,
        "evidence": null
      },
      "ר→א": {
        "status": "approved",
        "executable": true,
        "composition": "crossing",
        "evidence": {
          "programId": "bereshit-seed-05",
          "gateIndex": 1
        }
      },
      "א→ש": {
        "status": "approved",
        "executable": true,
        "composition": "continuation",
        "evidence": {
          "programId": "bereshit-seed-05",
          "gateIndex": 2
        }
      },
      "ש→א": {
        "status": "reserved",
        "executable": false,
        "composition": null,
        "evidence": null
      },
      "ב→ר": {
        "status": "approved",
        "executable": true,
        "composition": "crossing",
        "evidence": {
          "programId": "bereshit-seed-05",
          "gateIndex": 0
        }
      },
      "ר→ב": {
        "status": "reserved",
        "executable": false,
        "composition": null,
        "evidence": null
      },
      "ד→ח": {
        "status": "reserved",
        "executable": false,
        "composition": null,
        "evidence": null
      },
      "ח→ד": {
        "status": "approved",
        "executable": true,
        "composition": "crossing",
        "evidence": {
          "programId": "echad-seed-11",
          "gateIndex": 1
        }
      },
      "ד→ע": {
        "status": "approved",
        "executable": true,
        "composition": "crossing",
        "evidence": {
          "programId": "daat-seed-19",
          "gateIndex": 0
        }
      },
      "ע→ד": {
        "status": "reserved",
        "executable": false,
        "composition": null,
        "evidence": null
      },
      "ו→כ": {
        "status": "reserved",
        "executable": false,
        "composition": null,
        "evidence": null
      },
      "כ→ו": {
        "status": "approved",
        "executable": true,
        "composition": "crossing",
        "evidence": {
          "programId": "malkhut-seed-21",
          "gateIndex": 2
        }
      },
      "ו→ל": {
        "status": "reserved",
        "executable": false,
        "composition": null,
        "evidence": null
      },
      "ל→ו": {
        "status": "approved",
        "executable": true,
        "composition": "crossing",
        "evidence": {
          "programId": "shalom-seed-17",
          "gateIndex": 1
        }
      },
      "ו→מ": {
        "status": "approved",
        "executable": true,
        "composition": "crossing",
        "evidence": {
          "programId": "shalom-seed-17",
          "gateIndex": 2
        }
      },
      "מ→ו": {
        "status": "reserved",
        "executable": false,
        "composition": null,
        "evidence": null
      },
      "ו→ר": {
        "status": "approved",
        "executable": true,
        "composition": "continuation",
        "evidence": {
          "programId": "or-seed-09",
          "gateIndex": 1
        }
      },
      "ר→ו": {
        "status": "reserved",
        "executable": false,
        "composition": null,
        "evidence": null
      },
      "ו→ת": {
        "status": "approved",
        "executable": true,
        "composition": "continuation",
        "evidence": {
          "programId": "malkhut-seed-21",
          "gateIndex": 3
        }
      },
      "ת→ו": {
        "status": "reserved",
        "executable": false,
        "composition": null,
        "evidence": null
      },
      "ח→י": {
        "status": "approved",
        "executable": true,
        "composition": "continuation",
        "evidence": {
          "programId": "chayim-seed-13",
          "gateIndex": 0
        }
      },
      "י→ח": {
        "status": "reserved",
        "executable": false,
        "composition": null,
        "evidence": null
      },
      "י→מ": {
        "status": "approved",
        "executable": true,
        "composition": "continuation",
        "evidence": {
          "programId": "chayim-seed-13",
          "gateIndex": 2
        }
      },
      "מ→י": {
        "status": "reserved",
        "executable": false,
        "composition": null,
        "evidence": null
      },
      "י→ש": {
        "status": "reserved",
        "executable": false,
        "composition": null,
        "evidence": null
      },
      "ש→י": {
        "status": "approved",
        "executable": true,
        "composition": "continuation",
        "evidence": {
          "programId": "bereshit-seed-05",
          "gateIndex": 3
        }
      },
      "י→ת": {
        "status": "approved",
        "executable": true,
        "composition": "crossing",
        "evidence": {
          "programId": "bereshit-seed-05",
          "gateIndex": 4
        }
      },
      "ת→י": {
        "status": "reserved",
        "executable": false,
        "composition": null,
        "evidence": null
      },
      "כ→ל": {
        "status": "reserved",
        "executable": false,
        "composition": null,
        "evidence": null
      },
      "ל→כ": {
        "status": "approved",
        "executable": true,
        "composition": "crossing",
        "evidence": {
          "programId": "malkhut-seed-21",
          "gateIndex": 1
        }
      },
      "ל→מ": {
        "status": "reserved",
        "executable": false,
        "composition": null,
        "evidence": null
      },
      "מ→ל": {
        "status": "approved",
        "executable": true,
        "composition": "continuation",
        "evidence": {
          "programId": "malkhut-seed-21",
          "gateIndex": 0
        }
      },
      "ל→ש": {
        "status": "reserved",
        "executable": false,
        "composition": null,
        "evidence": null
      },
      "ש→ל": {
        "status": "approved",
        "executable": true,
        "composition": "continuation",
        "evidence": {
          "programId": "shalom-seed-17",
          "gateIndex": 0
        }
      },
      "מ→ת": {
        "status": "approved",
        "executable": true,
        "composition": "crossing",
        "evidence": {
          "programId": "emet-seed-07",
          "gateIndex": 1
        }
      },
      "ת→מ": {
        "status": "reserved",
        "executable": false,
        "composition": null,
        "evidence": null
      },
      "ע→ת": {
        "status": "approved",
        "executable": true,
        "composition": "crossing",
        "evidence": {
          "programId": "daat-seed-19",
          "gateIndex": 1
        }
      },
      "ת→ע": {
        "status": "reserved",
        "executable": false,
        "composition": null,
        "evidence": null
      }
    }
  },
  "programs": [
    {
      "id": "or-seed-09",
      "source": "אור",
      "seed": 9,
      "profile": "ivritcode-qec-bridge-0.1",
      "executedLetters": "אור",
      "steps": 3,
      "occurrences": [
        {
          "left": "א",
          "right": "ו",
          "gate": "א־ו",
          "startInstruction": 0,
          "endInstruction": 1
        },
        {
          "left": "ו",
          "right": "ר",
          "gate": "ו־ר",
          "startInstruction": 1,
          "endInstruction": 2
        }
      ]
    },
    {
      "id": "shalom-seed-17",
      "source": "שלום",
      "seed": 17,
      "profile": "ivritcode-qec-bridge-0.1",
      "executedLetters": "שלומ",
      "steps": 4,
      "occurrences": [
        {
          "left": "ש",
          "right": "ל",
          "gate": "ש־ל",
          "startInstruction": 0,
          "endInstruction": 1
        },
        {
          "left": "ל",
          "right": "ו",
          "gate": "ל־ו",
          "startInstruction": 1,
          "endInstruction": 2
        },
        {
          "left": "ו",
          "right": "מ",
          "gate": "ו־מ",
          "startInstruction": 2,
          "endInstruction": 3
        }
      ]
    },
    {
      "id": "bereshit-seed-05",
      "source": "בראשית",
      "seed": 5,
      "profile": "ivritcode-qec-bridge-0.1",
      "executedLetters": "בראשית",
      "steps": 6,
      "occurrences": [
        {
          "left": "ב",
          "right": "ר",
          "gate": "ב־ר",
          "startInstruction": 0,
          "endInstruction": 1
        },
        {
          "left": "ר",
          "right": "א",
          "gate": "ר־א",
          "startInstruction": 1,
          "endInstruction": 2
        },
        {
          "left": "א",
          "right": "ש",
          "gate": "א־ש",
          "startInstruction": 2,
          "endInstruction": 3
        },
        {
          "left": "ש",
          "right": "י",
          "gate": "ש־י",
          "startInstruction": 3,
          "endInstruction": 4
        },
        {
          "left": "י",
          "right": "ת",
          "gate": "י־ת",
          "startInstruction": 4,
          "endInstruction": 5
        }
      ]
    },
    {
      "id": "emet-seed-07",
      "source": "אמת",
      "seed": 7,
      "profile": "ivritcode-qec-bridge-0.1",
      "executedLetters": "אמת",
      "steps": 3,
      "occurrences": [
        {
          "left": "א",
          "right": "מ",
          "gate": "א־מ",
          "startInstruction": 0,
          "endInstruction": 1
        },
        {
          "left": "מ",
          "right": "ת",
          "gate": "מ־ת",
          "startInstruction": 1,
          "endInstruction": 2
        }
      ]
    },
    {
      "id": "echad-seed-11",
      "source": "אחד",
      "seed": 11,
      "profile": "ivritcode-qec-bridge-0.1",
      "executedLetters": "אחד",
      "steps": 3,
      "occurrences": [
        {
          "left": "א",
          "right": "ח",
          "gate": "א־ח",
          "startInstruction": 0,
          "endInstruction": 1
        },
        {
          "left": "ח",
          "right": "ד",
          "gate": "ח־ד",
          "startInstruction": 1,
          "endInstruction": 2
        }
      ]
    },
    {
      "id": "chayim-seed-13",
      "source": "חיים",
      "seed": 13,
      "profile": "ivritcode-qec-bridge-0.1",
      "executedLetters": "חיימ",
      "steps": 4,
      "occurrences": [
        {
          "left": "ח",
          "right": "י",
          "gate": "ח־י",
          "startInstruction": 0,
          "endInstruction": 1
        },
        {
          "left": "י",
          "right": "מ",
          "gate": "י־מ",
          "startInstruction": 2,
          "endInstruction": 3
        }
      ]
    },
    {
      "id": "daat-seed-19",
      "source": "דעת",
      "seed": 19,
      "profile": "ivritcode-qec-bridge-0.1",
      "executedLetters": "דעת",
      "steps": 3,
      "occurrences": [
        {
          "left": "ד",
          "right": "ע",
          "gate": "ד־ע",
          "startInstruction": 0,
          "endInstruction": 1
        },
        {
          "left": "ע",
          "right": "ת",
          "gate": "ע־ת",
          "startInstruction": 1,
          "endInstruction": 2
        }
      ]
    },
    {
      "id": "malkhut-seed-21",
      "source": "מלכות",
      "seed": 21,
      "profile": "ivritcode-qec-bridge-0.1",
      "executedLetters": "מלכות",
      "steps": 5,
      "occurrences": [
        {
          "left": "מ",
          "right": "ל",
          "gate": "מ־ל",
          "startInstruction": 0,
          "endInstruction": 1
        },
        {
          "left": "ל",
          "right": "כ",
          "gate": "ל־כ",
          "startInstruction": 1,
          "endInstruction": 2
        },
        {
          "left": "כ",
          "right": "ו",
          "gate": "כ־ו",
          "startInstruction": 2,
          "endInstruction": 3
        },
        {
          "left": "ו",
          "right": "ת",
          "gate": "ו־ת",
          "startInstruction": 3,
          "endInstruction": 4
        }
      ]
    }
  ]
};
