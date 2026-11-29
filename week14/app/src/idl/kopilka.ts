/**
 * Program IDL in camelCase format in order to be used in JS/TS.
 *
 * Note that this is only a type helper and is not the actual IDL. The original
 * IDL can be found at `target/idl/kopilka.json`.
 */
export type Kopilka = {
  "address": "B7qu1F2A44ULvyf8PGaP4PqBFn7DF3pB7ybyc9X5pz27",
  "metadata": {
    "name": "kopilka",
    "version": "0.1.0",
    "spec": "0.1.0",
    "description": "Kopilka: копилка-цель на Solana (Anchor)"
  },
  "instructions": [
    {
      "name": "cancel",
      "docs": [
        "Создатель отменяет сбор, пока цель не собрана: открывается возврат взносов."
      ],
      "discriminator": [
        232,
        219,
        223,
        41,
        219,
        236,
        220,
        190
      ],
      "accounts": [
        {
          "name": "creator",
          "signer": true,
          "relations": [
            "jar"
          ]
        },
        {
          "name": "jar",
          "writable": true
        }
      ],
      "args": []
    },
    {
      "name": "claim",
      "docs": [
        "Получатель забирает всё, когда цель собрана."
      ],
      "discriminator": [
        62,
        198,
        214,
        193,
        213,
        159,
        108,
        210
      ],
      "accounts": [
        {
          "name": "beneficiary",
          "signer": true,
          "relations": [
            "jar"
          ]
        },
        {
          "name": "jar",
          "writable": true
        },
        {
          "name": "mint",
          "relations": [
            "jar"
          ]
        },
        {
          "name": "vault",
          "writable": true,
          "relations": [
            "jar"
          ]
        },
        {
          "name": "beneficiaryTokenAccount",
          "writable": true
        },
        {
          "name": "tokenProgram"
        }
      ],
      "args": []
    },
    {
      "name": "contribute",
      "docs": [
        "Скинуться в копилку. Можно несколько раз, взносы суммируются."
      ],
      "discriminator": [
        82,
        33,
        68,
        131,
        32,
        0,
        205,
        95
      ],
      "accounts": [
        {
          "name": "contributor",
          "writable": true,
          "signer": true
        },
        {
          "name": "jar",
          "writable": true
        },
        {
          "name": "contribution",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  116,
                  114,
                  105,
                  98,
                  117,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "jar"
              },
              {
                "kind": "account",
                "path": "contributor"
              }
            ]
          }
        },
        {
          "name": "mint",
          "relations": [
            "jar"
          ]
        },
        {
          "name": "vault",
          "writable": true,
          "relations": [
            "jar"
          ]
        },
        {
          "name": "contributorTokenAccount",
          "writable": true
        },
        {
          "name": "tokenProgram"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "amount",
          "type": "u64"
        }
      ]
    },
    {
      "name": "createJar",
      "docs": [
        "Создать копилку: цель, дедлайн (unix-время), получатель, название."
      ],
      "discriminator": [
        79,
        12,
        25,
        249,
        245,
        177,
        203,
        232
      ],
      "accounts": [
        {
          "name": "creator",
          "writable": true,
          "signer": true
        },
        {
          "name": "beneficiary"
        },
        {
          "name": "mint"
        },
        {
          "name": "jar",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  106,
                  97,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "creator"
              },
              {
                "kind": "arg",
                "path": "jarId"
              }
            ]
          }
        },
        {
          "name": "vault",
          "docs": [
            "Счёт копилки: токены лежат здесь, распоряжается только PDA копилки."
          ],
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  106,
                  97,
                  114,
                  95,
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "jar"
              }
            ]
          }
        },
        {
          "name": "tokenProgram"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "jarId",
          "type": "u64"
        },
        {
          "name": "goal",
          "type": "u64"
        },
        {
          "name": "deadline",
          "type": "i64"
        },
        {
          "name": "title",
          "type": "string"
        }
      ]
    },
    {
      "name": "refund",
      "docs": [
        "Участник забирает свой взнос: после дедлайна без цели или после отмены."
      ],
      "discriminator": [
        2,
        96,
        183,
        251,
        63,
        208,
        46,
        46
      ],
      "accounts": [
        {
          "name": "contributor",
          "writable": true,
          "signer": true,
          "relations": [
            "contribution"
          ]
        },
        {
          "name": "jar",
          "writable": true,
          "relations": [
            "contribution"
          ]
        },
        {
          "name": "contribution",
          "docs": [
            "Закрывается после возврата: рента возвращается участнику, второй раз вернуть нельзя."
          ],
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  116,
                  114,
                  105,
                  98,
                  117,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "jar"
              },
              {
                "kind": "account",
                "path": "contributor"
              }
            ]
          }
        },
        {
          "name": "mint",
          "relations": [
            "jar"
          ]
        },
        {
          "name": "vault",
          "writable": true,
          "relations": [
            "jar"
          ]
        },
        {
          "name": "contributorTokenAccount",
          "writable": true
        },
        {
          "name": "tokenProgram"
        }
      ],
      "args": []
    }
  ],
  "accounts": [
    {
      "name": "contribution",
      "discriminator": [
        182,
        187,
        14,
        111,
        72,
        167,
        242,
        212
      ]
    },
    {
      "name": "jar",
      "discriminator": [
        197,
        50,
        234,
        142,
        247,
        216,
        114,
        137
      ]
    }
  ],
  "events": [
    {
      "name": "claimed",
      "discriminator": [
        217,
        192,
        123,
        72,
        108,
        150,
        248,
        33
      ]
    },
    {
      "name": "contributed",
      "discriminator": [
        196,
        199,
        157,
        136,
        180,
        222,
        100,
        118
      ]
    },
    {
      "name": "refunded",
      "discriminator": [
        35,
        103,
        149,
        246,
        196,
        123,
        221,
        99
      ]
    }
  ],
  "errors": [
    {
      "code": 6000,
      "name": "zeroGoal",
      "msg": "Цель должна быть больше нуля"
    },
    {
      "code": 6001,
      "name": "deadlineInPast",
      "msg": "Дедлайн должен быть в будущем"
    },
    {
      "code": 6002,
      "name": "badTitle",
      "msg": "Название пустое или длиннее 64 байт"
    },
    {
      "code": 6003,
      "name": "zeroAmount",
      "msg": "Сумма должна быть больше нуля"
    },
    {
      "code": 6004,
      "name": "notOpen",
      "msg": "Сбор закрыт"
    },
    {
      "code": 6005,
      "name": "deadlinePassed",
      "msg": "Дедлайн прошёл — взносы больше не принимаются"
    },
    {
      "code": 6006,
      "name": "goalNotReached",
      "msg": "Цель ещё не собрана"
    },
    {
      "code": 6007,
      "name": "goalReached",
      "msg": "Цель уже собрана — отменить или вернуть взнос нельзя"
    },
    {
      "code": 6008,
      "name": "refundNotAvailable",
      "msg": "Возврат ещё недоступен: дедлайн не прошёл и сбор не отменён"
    },
    {
      "code": 6009,
      "name": "notBeneficiary",
      "msg": "Это может сделать только получатель"
    },
    {
      "code": 6010,
      "name": "notCreator",
      "msg": "Это может сделать только создатель"
    },
    {
      "code": 6011,
      "name": "mathOverflow",
      "msg": "Переполнение при расчёте"
    }
  ],
  "types": [
    {
      "name": "claimed",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "jar",
            "type": "pubkey"
          },
          {
            "name": "beneficiary",
            "type": "pubkey"
          },
          {
            "name": "amount",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "contributed",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "jar",
            "type": "pubkey"
          },
          {
            "name": "contributor",
            "type": "pubkey"
          },
          {
            "name": "amount",
            "type": "u64"
          },
          {
            "name": "raised",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "contribution",
      "docs": [
        "Взнос одного участника. PDA: [\"contribution\", jar, contributor]."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "jar",
            "type": "pubkey"
          },
          {
            "name": "contributor",
            "type": "pubkey"
          },
          {
            "name": "amount",
            "type": "u64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "jar",
      "docs": [
        "Копилка. PDA: [\"jar\", creator, jar_id]."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "creator",
            "type": "pubkey"
          },
          {
            "name": "beneficiary",
            "type": "pubkey"
          },
          {
            "name": "mint",
            "type": "pubkey"
          },
          {
            "name": "vault",
            "type": "pubkey"
          },
          {
            "name": "jarId",
            "type": "u64"
          },
          {
            "name": "goal",
            "docs": [
              "Цель в минимальных единицах токена"
            ],
            "type": "u64"
          },
          {
            "name": "raised",
            "docs": [
              "Сколько собрано (за вычетом возвратов)"
            ],
            "type": "u64"
          },
          {
            "name": "deadline",
            "type": "i64"
          },
          {
            "name": "contributors",
            "type": "u32"
          },
          {
            "name": "status",
            "type": {
              "defined": {
                "name": "jarStatus"
              }
            }
          },
          {
            "name": "title",
            "type": "string"
          },
          {
            "name": "bump",
            "type": "u8"
          },
          {
            "name": "vaultBump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "jarStatus",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "open"
          },
          {
            "name": "claimed"
          },
          {
            "name": "cancelled"
          }
        ]
      }
    },
    {
      "name": "refunded",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "jar",
            "type": "pubkey"
          },
          {
            "name": "contributor",
            "type": "pubkey"
          },
          {
            "name": "amount",
            "type": "u64"
          }
        ]
      }
    }
  ]
};
