/**
 * Program IDL in camelCase format in order to be used in JS/TS.
 *
 * Note that this is only a type helper and is not the actual IDL. The original
 * IDL can be found at `target/idl/bagdraft.json`.
 */
export type Bagdraft = {
  "address": "3twohhz1venFDKkSZUv5dC3f4kKtmcVqZB6NFXc4H8Co",
  "metadata": {
    "name": "bagdraft",
    "version": "0.1.0",
    "spec": "0.1.0",
    "description": "Fantasy snake draft of real tokens on MagicBlock Ephemeral Rollups"
  },
  "instructions": [
    {
      "name": "abortRoom",
      "docs": [
        "ER. Calls off a room whose deal never landed and returns it to Solana."
      ],
      "discriminator": [
        100,
        86,
        24,
        122,
        94,
        11,
        32,
        84
      ],
      "accounts": [
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "room",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  111,
                  111,
                  109
                ]
              },
              {
                "kind": "account",
                "path": "room.id",
                "account": "room"
              }
            ]
          }
        },
        {
          "name": "seals",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  101,
                  97,
                  108,
                  115
                ]
              },
              {
                "kind": "account",
                "path": "room"
              }
            ]
          }
        },
        {
          "name": "magicProgram",
          "address": "Magic11111111111111111111111111111111111111"
        },
        {
          "name": "magicContext",
          "writable": true,
          "address": "MagicContext1111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "callbackDeal",
      "docs": [
        "ER. VRF callback that deals the pack and the pick order."
      ],
      "discriminator": [
        180,
        17,
        166,
        178,
        30,
        59,
        141,
        223
      ],
      "accounts": [
        {
          "name": "vrfProgramIdentity",
          "docs": [
            "Scoped VRF identity PDA, bound to this program. Its presence as a signer proves",
            "the callback was issued by the VRF program for this program."
          ],
          "signer": true,
          "address": "BArwFFNg6EYUKeiokTnJ3NXXbeUPta754z9ZZPFi9LG5"
        },
        {
          "name": "room",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  111,
                  111,
                  109
                ]
              },
              {
                "kind": "account",
                "path": "room.id",
                "account": "room"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "randomness",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        }
      ]
    },
    {
      "name": "claimName",
      "docs": [
        "Base. Gives the player's wallet a username, once and for good."
      ],
      "discriminator": [
        198,
        183,
        177,
        101,
        183,
        218,
        69,
        237
      ],
      "accounts": [
        {
          "name": "player",
          "writable": true,
          "signer": true
        },
        {
          "name": "nameRecord",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  110,
                  97,
                  109,
                  101
                ]
              },
              {
                "kind": "arg",
                "path": "name"
              }
            ]
          }
        },
        {
          "name": "profile",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  114,
                  111,
                  102,
                  105,
                  108,
                  101
                ]
              },
              {
                "kind": "account",
                "path": "player"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "name",
          "type": "string"
        }
      ]
    },
    {
      "name": "createRoom",
      "docs": [
        "Base. Opens a room with the creator in seat 0."
      ],
      "discriminator": [
        130,
        166,
        32,
        2,
        247,
        120,
        178,
        53
      ],
      "accounts": [
        {
          "name": "creator",
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "room",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  111,
                  111,
                  109
                ]
              },
              {
                "kind": "account",
                "path": "config.nextRoomId",
                "account": "config"
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "room"
              }
            ]
          }
        },
        {
          "name": "seals",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  101,
                  97,
                  108,
                  115
                ]
              },
              {
                "kind": "account",
                "path": "room"
              }
            ]
          }
        },
        {
          "name": "creatorToken",
          "writable": true
        },
        {
          "name": "mint",
          "relations": [
            "config"
          ]
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "matchSeconds",
          "type": "u32"
        }
      ]
    },
    {
      "name": "deal",
      "docs": [
        "ER. Requests the VRF deal."
      ],
      "discriminator": [
        128,
        0,
        138,
        208,
        72,
        249,
        203,
        239
      ],
      "accounts": [
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "room",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  111,
                  111,
                  109
                ]
              },
              {
                "kind": "account",
                "path": "room.id",
                "account": "room"
              }
            ]
          }
        },
        {
          "name": "oracleQueue",
          "writable": true,
          "address": "5hBR571xnXppuCPveTrctfTU7tJLSN94nq7kv7FRK5Tc"
        },
        {
          "name": "programIdentity",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  105,
                  100,
                  101,
                  110,
                  116,
                  105,
                  116,
                  121
                ]
              }
            ]
          }
        },
        {
          "name": "vrfProgram",
          "address": "Vrf1RNUjXmQGjmQrQLvJHs9SNkvDJEsRVFPkfSQUwGz"
        },
        {
          "name": "slotHashes",
          "address": "SysvarS1otHashes111111111111111111111111111"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "fillWithBots",
      "docs": [
        "Base. Seats house bots in every empty seat."
      ],
      "discriminator": [
        138,
        68,
        14,
        255,
        100,
        250,
        216,
        40
      ],
      "accounts": [
        {
          "name": "caller",
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "room",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  111,
                  111,
                  109
                ]
              },
              {
                "kind": "account",
                "path": "room.id",
                "account": "room"
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "room"
              }
            ]
          }
        },
        {
          "name": "houseVault",
          "writable": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": []
    },
    {
      "name": "finalize",
      "docs": [
        "ER. Stops the crank and commits the ended room back to Solana."
      ],
      "discriminator": [
        171,
        61,
        218,
        56,
        127,
        115,
        12,
        217
      ],
      "accounts": [
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "room",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  111,
                  111,
                  109
                ]
              },
              {
                "kind": "account",
                "path": "room.id",
                "account": "room"
              }
            ]
          }
        },
        {
          "name": "seals",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  101,
                  97,
                  108,
                  115
                ]
              },
              {
                "kind": "account",
                "path": "room"
              }
            ]
          }
        },
        {
          "name": "permission",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  101,
                  114,
                  109,
                  105,
                  115,
                  115,
                  105,
                  111,
                  110,
                  58
                ]
              },
              {
                "kind": "account",
                "path": "seals"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                136,
                161,
                10,
                196,
                33,
                152,
                1,
                214,
                246,
                106,
                29,
                60,
                6,
                152,
                192,
                102,
                169,
                175,
                212,
                217,
                180,
                252,
                231,
                71,
                151,
                141,
                209,
                5,
                168,
                212,
                103,
                82
              ]
            }
          }
        },
        {
          "name": "permissionProgram",
          "address": "ACLseoPoyC3cBqoUtkbjZ4aDrkurZW86v19pXz2XQnp1"
        },
        {
          "name": "crank",
          "writable": true
        },
        {
          "name": "magicVault",
          "writable": true,
          "address": "MagicVau1t999999999999999999999999999999999"
        },
        {
          "name": "hydraProgram",
          "address": "eHyd5BU8QffvHi4GnXwxrK4WpS7pM2x9UGKHBWii7mf"
        },
        {
          "name": "magicProgram",
          "address": "Magic11111111111111111111111111111111111111"
        },
        {
          "name": "magicContext",
          "writable": true,
          "address": "MagicContext1111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "initConfig",
      "docs": [
        "Base. Creates the config and the house vault."
      ],
      "discriminator": [
        23,
        235,
        115,
        232,
        168,
        96,
        1,
        231
      ],
      "accounts": [
        {
          "name": "admin",
          "writable": true,
          "signer": true
        },
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "mint"
        },
        {
          "name": "houseVault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  104,
                  111,
                  117,
                  115,
                  101
                ]
              }
            ]
          }
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "params",
          "type": {
            "defined": {
              "name": "configParams"
            }
          }
        }
      ]
    },
    {
      "name": "joinRoom",
      "docs": [
        "Base. Takes the next free seat."
      ],
      "discriminator": [
        95,
        232,
        188,
        81,
        124,
        130,
        78,
        139
      ],
      "accounts": [
        {
          "name": "player",
          "signer": true
        },
        {
          "name": "room",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  111,
                  111,
                  109
                ]
              },
              {
                "kind": "account",
                "path": "room.id",
                "account": "room"
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "room"
              }
            ]
          }
        },
        {
          "name": "playerToken",
          "writable": true
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": []
    },
    {
      "name": "pick",
      "docs": [
        "ER. Drafts a pack slot, signed by the player or their session key."
      ],
      "discriminator": [
        245,
        194,
        203,
        3,
        198,
        81,
        178,
        103
      ],
      "accounts": [
        {
          "name": "signer",
          "docs": [
            "The player's wallet, or a session key the player created."
          ],
          "signer": true
        },
        {
          "name": "player"
        },
        {
          "name": "room",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  111,
                  111,
                  109
                ]
              },
              {
                "kind": "account",
                "path": "room.id",
                "account": "room"
              }
            ]
          }
        },
        {
          "name": "sessionToken",
          "optional": true
        }
      ],
      "args": [
        {
          "name": "slot",
          "type": "u8"
        }
      ]
    },
    {
      "name": "processUndelegation",
      "discriminator": [
        196,
        28,
        41,
        206,
        48,
        37,
        51,
        167
      ],
      "accounts": [
        {
          "name": "baseAccount",
          "writable": true
        },
        {
          "name": "buffer",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  117,
                  110,
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  101,
                  45,
                  98,
                  117,
                  102,
                  102,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "baseAccount"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                181,
                183,
                0,
                225,
                242,
                87,
                58,
                192,
                204,
                6,
                34,
                1,
                52,
                74,
                207,
                151,
                184,
                53,
                6,
                235,
                140,
                229,
                25,
                152,
                204,
                98,
                126,
                24,
                147,
                128,
                167,
                62
              ]
            }
          }
        },
        {
          "name": "payer",
          "writable": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "accountSeeds",
          "type": {
            "vec": "bytes"
          }
        }
      ]
    },
    {
      "name": "refund",
      "docs": [
        "Base. Cancels an unfilled room, or refunds an aborted one."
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
          "name": "caller",
          "signer": true
        },
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "room",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  111,
                  111,
                  109
                ]
              },
              {
                "kind": "account",
                "path": "room.id",
                "account": "room"
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "room"
              }
            ]
          }
        },
        {
          "name": "houseVault",
          "writable": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": []
    },
    {
      "name": "sealCaptain",
      "docs": [
        "ER. Seals one of the player's picks as captain, hidden on the TEE until the race starts."
      ],
      "discriminator": [
        8,
        237,
        21,
        113,
        122,
        219,
        228,
        223
      ],
      "accounts": [
        {
          "name": "signer",
          "docs": [
            "The player's wallet, or a session key the player created."
          ],
          "signer": true
        },
        {
          "name": "player"
        },
        {
          "name": "room",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  111,
                  111,
                  109
                ]
              },
              {
                "kind": "account",
                "path": "room.id",
                "account": "room"
              }
            ]
          }
        },
        {
          "name": "seals",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  101,
                  97,
                  108,
                  115
                ]
              },
              {
                "kind": "account",
                "path": "room"
              }
            ]
          }
        },
        {
          "name": "sessionToken",
          "optional": true
        }
      ],
      "args": [
        {
          "name": "slot",
          "type": "u8"
        }
      ]
    },
    {
      "name": "settle",
      "docs": [
        "Base. Pays out the pot."
      ],
      "discriminator": [
        175,
        42,
        185,
        87,
        144,
        131,
        102,
        212
      ],
      "accounts": [
        {
          "name": "config",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        },
        {
          "name": "room",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  111,
                  111,
                  109
                ]
              },
              {
                "kind": "account",
                "path": "room.id",
                "account": "room"
              }
            ]
          }
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "room"
              }
            ]
          }
        },
        {
          "name": "houseVault",
          "writable": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "winnerToken",
          "docs": [
            "The winner's token account; omitted when the winner is a bot."
          ],
          "writable": true,
          "optional": true
        },
        {
          "name": "runnerUpToken",
          "docs": [
            "The runner-up's token account; omitted when the runner-up is a bot."
          ],
          "writable": true,
          "optional": true
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": []
    },
    {
      "name": "startDraft",
      "docs": [
        "ER. Creates the crank and starts the pick clock."
      ],
      "discriminator": [
        176,
        35,
        183,
        108,
        118,
        124,
        216,
        7
      ],
      "accounts": [
        {
          "name": "payer",
          "signer": true
        },
        {
          "name": "room",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  111,
                  111,
                  109
                ]
              },
              {
                "kind": "account",
                "path": "room.id",
                "account": "room"
              }
            ]
          }
        },
        {
          "name": "seals",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  101,
                  97,
                  108,
                  115
                ]
              },
              {
                "kind": "account",
                "path": "room"
              }
            ]
          }
        },
        {
          "name": "permission",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  112,
                  101,
                  114,
                  109,
                  105,
                  115,
                  115,
                  105,
                  111,
                  110,
                  58
                ]
              },
              {
                "kind": "account",
                "path": "seals"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                136,
                161,
                10,
                196,
                33,
                152,
                1,
                214,
                246,
                106,
                29,
                60,
                6,
                152,
                192,
                102,
                169,
                175,
                212,
                217,
                180,
                252,
                231,
                71,
                151,
                141,
                209,
                5,
                168,
                212,
                103,
                82
              ]
            }
          }
        },
        {
          "name": "permissionProgram",
          "address": "ACLseoPoyC3cBqoUtkbjZ4aDrkurZW86v19pXz2XQnp1"
        },
        {
          "name": "crank",
          "writable": true
        },
        {
          "name": "magicVault",
          "writable": true,
          "address": "MagicVau1t999999999999999999999999999999999"
        },
        {
          "name": "magicProgram",
          "address": "Magic11111111111111111111111111111111111111"
        },
        {
          "name": "hydraProgram",
          "address": "eHyd5BU8QffvHi4GnXwxrK4WpS7pM2x9UGKHBWii7mf"
        }
      ],
      "args": []
    },
    {
      "name": "startRoom",
      "docs": [
        "Base. Delegates a full room to the rollup."
      ],
      "discriminator": [
        1,
        255,
        77,
        194,
        171,
        170,
        62,
        248
      ],
      "accounts": [
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "bufferRoom",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  98,
                  117,
                  102,
                  102,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "room"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                43,
                5,
                246,
                171,
                178,
                33,
                5,
                171,
                136,
                182,
                113,
                131,
                236,
                59,
                95,
                156,
                156,
                103,
                229,
                191,
                199,
                108,
                40,
                87,
                182,
                46,
                235,
                203,
                83,
                71,
                106,
                184
              ]
            }
          }
        },
        {
          "name": "delegationRecordRoom",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "room"
              }
            ],
            "program": {
              "kind": "account",
              "path": "delegationProgram"
            }
          }
        },
        {
          "name": "delegationMetadataRoom",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  105,
                  111,
                  110,
                  45,
                  109,
                  101,
                  116,
                  97,
                  100,
                  97,
                  116,
                  97
                ]
              },
              {
                "kind": "account",
                "path": "room"
              }
            ],
            "program": {
              "kind": "account",
              "path": "delegationProgram"
            }
          }
        },
        {
          "name": "room",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  111,
                  111,
                  109
                ]
              },
              {
                "kind": "arg",
                "path": "roomId"
              }
            ]
          }
        },
        {
          "name": "bufferSeals",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  98,
                  117,
                  102,
                  102,
                  101,
                  114
                ]
              },
              {
                "kind": "account",
                "path": "seals"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                43,
                5,
                246,
                171,
                178,
                33,
                5,
                171,
                136,
                182,
                113,
                131,
                236,
                59,
                95,
                156,
                156,
                103,
                229,
                191,
                199,
                108,
                40,
                87,
                182,
                46,
                235,
                203,
                83,
                71,
                106,
                184
              ]
            }
          }
        },
        {
          "name": "delegationRecordSeals",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "seals"
              }
            ],
            "program": {
              "kind": "account",
              "path": "delegationProgram"
            }
          }
        },
        {
          "name": "delegationMetadataSeals",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  100,
                  101,
                  108,
                  101,
                  103,
                  97,
                  116,
                  105,
                  111,
                  110,
                  45,
                  109,
                  101,
                  116,
                  97,
                  100,
                  97,
                  116,
                  97
                ]
              },
              {
                "kind": "account",
                "path": "seals"
              }
            ],
            "program": {
              "kind": "account",
              "path": "delegationProgram"
            }
          }
        },
        {
          "name": "seals",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  101,
                  97,
                  108,
                  115
                ]
              },
              {
                "kind": "account",
                "path": "room"
              }
            ]
          }
        },
        {
          "name": "ownerProgram",
          "address": "3twohhz1venFDKkSZUv5dC3f4kKtmcVqZB6NFXc4H8Co"
        },
        {
          "name": "delegationProgram",
          "address": "DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "roomId",
          "type": "u64"
        }
      ]
    },
    {
      "name": "tick",
      "docs": [
        "ER, crank only. Auto-picks and rings the opening and final bells."
      ],
      "discriminator": [
        92,
        79,
        44,
        8,
        101,
        80,
        63,
        15
      ],
      "accounts": [
        {
          "name": "room",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  111,
                  111,
                  109
                ]
              },
              {
                "kind": "account",
                "path": "room.id",
                "account": "room"
              }
            ]
          }
        },
        {
          "name": "instructionsSysvar",
          "address": "Sysvar1nstructions1111111111111111111111111"
        },
        {
          "name": "seals",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  115,
                  101,
                  97,
                  108,
                  115
                ]
              },
              {
                "kind": "account",
                "path": "room"
              }
            ]
          }
        }
      ],
      "args": []
    },
    {
      "name": "updateConfig",
      "docs": [
        "Base. Admin retunes buy-in and timing for new rooms."
      ],
      "discriminator": [
        29,
        158,
        252,
        191,
        10,
        83,
        219,
        99
      ],
      "accounts": [
        {
          "name": "admin",
          "signer": true,
          "relations": [
            "config"
          ]
        },
        {
          "name": "config",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  99,
                  111,
                  110,
                  102,
                  105,
                  103
                ]
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "params",
          "type": {
            "defined": {
              "name": "configParams"
            }
          }
        }
      ]
    }
  ],
  "accounts": [
    {
      "name": "config",
      "discriminator": [
        155,
        12,
        170,
        224,
        30,
        250,
        204,
        130
      ]
    },
    {
      "name": "nameRecord",
      "discriminator": [
        254,
        22,
        17,
        161,
        229,
        49,
        238,
        105
      ]
    },
    {
      "name": "profile",
      "discriminator": [
        184,
        101,
        165,
        188,
        95,
        63,
        127,
        188
      ]
    },
    {
      "name": "room",
      "discriminator": [
        156,
        199,
        67,
        27,
        222,
        23,
        185,
        94
      ]
    },
    {
      "name": "seals",
      "discriminator": [
        15,
        82,
        24,
        201,
        149,
        43,
        202,
        155
      ]
    }
  ],
  "errors": [
    {
      "code": 6000,
      "name": "wrongState",
      "msg": "The room is not in the state this instruction needs"
    },
    {
      "code": 6001,
      "name": "roomFull",
      "msg": "The room is full"
    },
    {
      "code": 6002,
      "name": "alreadySeated",
      "msg": "This wallet already has a seat in the room"
    },
    {
      "code": 6003,
      "name": "roomNotFull",
      "msg": "The room needs every seat filled first"
    },
    {
      "code": 6004,
      "name": "fillWindowOpen",
      "msg": "Bots can join only after the fill window, unless the creator asks"
    },
    {
      "code": 6005,
      "name": "invalidMatchLength",
      "msg": "Match length is out of range"
    },
    {
      "code": 6006,
      "name": "invalidTiming",
      "msg": "Timing parameter is out of range"
    },
    {
      "code": 6007,
      "name": "notYourTurn",
      "msg": "It is not this player's turn"
    },
    {
      "code": 6008,
      "name": "notSeated",
      "msg": "This wallet has no seat in the room"
    },
    {
      "code": 6009,
      "name": "notYourPick",
      "msg": "A captain must be one of the player's own picks"
    },
    {
      "code": 6010,
      "name": "slotUnavailable",
      "msg": "That token is not in the pack or was already picked"
    },
    {
      "code": 6011,
      "name": "draftOver",
      "msg": "The draft is over"
    },
    {
      "code": 6012,
      "name": "dealPending",
      "msg": "A deal is already pending"
    },
    {
      "code": 6013,
      "name": "wrongFeed",
      "msg": "Unexpected price feed account"
    },
    {
      "code": 6014,
      "name": "stalePrice",
      "msg": "The price feed is stale or invalid"
    },
    {
      "code": 6015,
      "name": "wrongCrank",
      "msg": "Unexpected crank account"
    },
    {
      "code": 6016,
      "name": "wrongPayoutAccount",
      "msg": "Unexpected payout account"
    },
    {
      "code": 6017,
      "name": "houseUnderfunded",
      "msg": "The house vault cannot cover the bot seats"
    },
    {
      "code": 6018,
      "name": "cancelTooEarly",
      "msg": "Only the host can cancel the room this early"
    },
    {
      "code": 6019,
      "name": "abortTooEarly",
      "msg": "The deal is still within its retry window"
    },
    {
      "code": 6020,
      "name": "overflow",
      "msg": "Arithmetic overflow"
    },
    {
      "code": 6021,
      "name": "invalidName",
      "msg": "A username has 3 to 12 lowercase letters, numbers or underscores"
    },
    {
      "code": 6022,
      "name": "reservedName",
      "msg": "This username is reserved"
    }
  ],
  "types": [
    {
      "name": "config",
      "docs": [
        "Global settings and the house bank that funds bot seats. Lives on Solana only."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "admin",
            "type": "pubkey"
          },
          {
            "name": "mint",
            "docs": [
              "The stablecoin rooms are played in."
            ],
            "type": "pubkey"
          },
          {
            "name": "houseVault",
            "docs": [
              "Token account owned by this config PDA: funds bot seats, receives fees and bot winnings."
            ],
            "type": "pubkey"
          },
          {
            "name": "buyIn",
            "type": "u64"
          },
          {
            "name": "pickSeconds",
            "docs": [
              "Seconds a human has to pick before the crank picks for them."
            ],
            "type": "u8"
          },
          {
            "name": "botPickSeconds",
            "docs": [
              "Seconds a bot waits before its pick, so the draft reads like a draft."
            ],
            "type": "u8"
          },
          {
            "name": "fillSeconds",
            "docs": [
              "Seconds after creation before anyone may fill a room with bots."
            ],
            "type": "u16"
          },
          {
            "name": "tickIntervalSlots",
            "docs": [
              "Rollup slots between crank ticks."
            ],
            "type": "u32"
          },
          {
            "name": "nextRoomId",
            "type": "u64"
          },
          {
            "name": "bump",
            "type": "u8"
          },
          {
            "name": "houseBump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "configParams",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "buyIn",
            "type": "u64"
          },
          {
            "name": "pickSeconds",
            "type": "u8"
          },
          {
            "name": "botPickSeconds",
            "type": "u8"
          },
          {
            "name": "fillSeconds",
            "type": "u16"
          },
          {
            "name": "tickIntervalSlots",
            "type": "u32"
          }
        ]
      }
    },
    {
      "name": "nameRecord",
      "docs": [
        "Marks a username as taken. Its address comes from the name, so a name can exist only once.",
        "Lives on Solana only."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "owner",
            "type": "pubkey"
          }
        ]
      }
    },
    {
      "name": "profile",
      "docs": [
        "The username of a wallet. Its address comes from the wallet, so a wallet can have only one.",
        "Lives on Solana only."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "name",
            "type": "string"
          }
        ]
      }
    },
    {
      "name": "room",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "id",
            "type": "u64"
          },
          {
            "name": "bump",
            "type": "u8"
          },
          {
            "name": "vaultBump",
            "type": "u8"
          },
          {
            "name": "state",
            "type": {
              "defined": {
                "name": "roomState"
              }
            }
          },
          {
            "name": "creator",
            "type": "pubkey"
          },
          {
            "name": "buyIn",
            "type": "u64"
          },
          {
            "name": "matchSeconds",
            "type": "u32"
          },
          {
            "name": "pickSeconds",
            "type": "u8"
          },
          {
            "name": "botPickSeconds",
            "type": "u8"
          },
          {
            "name": "tickIntervalSlots",
            "type": "u32"
          },
          {
            "name": "createdAt",
            "type": "i64"
          },
          {
            "name": "fillDeadline",
            "type": "i64"
          },
          {
            "name": "seats",
            "docs": [
              "Seat owners. Bot seats hold the default key and are flagged in `bot_mask`."
            ],
            "type": {
              "array": [
                "pubkey",
                6
              ]
            }
          },
          {
            "name": "seatCount",
            "type": "u8"
          },
          {
            "name": "botMask",
            "type": "u8"
          },
          {
            "name": "dealRequestedAt",
            "type": "i64"
          },
          {
            "name": "randomness",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "pack",
            "docs": [
              "Catalog index of each pack slot, grouped by tier."
            ],
            "type": {
              "array": [
                "u8",
                18
              ]
            }
          },
          {
            "name": "order",
            "docs": [
              "Seat at each draft position for the first round."
            ],
            "type": {
              "array": [
                "u8",
                6
              ]
            }
          },
          {
            "name": "picks",
            "docs": [
              "Pack slot taken at each pick number, `EMPTY` until made."
            ],
            "type": {
              "array": [
                "u8",
                18
              ]
            }
          },
          {
            "name": "pickNo",
            "type": "u8"
          },
          {
            "name": "turnStartedAt",
            "type": "i64"
          },
          {
            "name": "crank",
            "type": "pubkey"
          },
          {
            "name": "entryPrices",
            "docs": [
              "Raw oracle price per pack slot at the opening bell and at the final bell."
            ],
            "type": {
              "array": [
                "i64",
                18
              ]
            }
          },
          {
            "name": "exitPrices",
            "type": {
              "array": [
                "i64",
                18
              ]
            }
          },
          {
            "name": "liveAt",
            "type": "i64"
          },
          {
            "name": "endsAt",
            "type": "i64"
          },
          {
            "name": "scores",
            "docs": [
              "Bag return per seat, in parts per million."
            ],
            "type": {
              "array": [
                "i64",
                6
              ]
            }
          },
          {
            "name": "captains",
            "docs": [
              "The captain each seat races with, `EMPTY` until the opening bell reveals them."
            ],
            "type": {
              "array": [
                "u8",
                6
              ]
            }
          },
          {
            "name": "winner",
            "type": "u8"
          },
          {
            "name": "runnerUp",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "roomState",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "open"
          },
          {
            "name": "starting"
          },
          {
            "name": "dealing"
          },
          {
            "name": "dealt"
          },
          {
            "name": "drafting"
          },
          {
            "name": "live"
          },
          {
            "name": "ended"
          },
          {
            "name": "settled"
          },
          {
            "name": "cancelled"
          }
        ]
      }
    },
    {
      "name": "seals",
      "docs": [
        "Each seat's sealed captain. Delegated with the room to the TEE rollup, where a private",
        "permission with no members keeps it unreadable to everyone; only the program reads it,",
        "at the opening bell."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "room",
            "type": "pubkey"
          },
          {
            "name": "bump",
            "type": "u8"
          },
          {
            "name": "captains",
            "docs": [
              "Pack slot each seat sealed as captain, `EMPTY` if none."
            ],
            "type": {
              "array": [
                "u8",
                6
              ]
            }
          }
        ]
      }
    },
    {
      "name": "sessionTokenV2",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "authority",
            "type": "pubkey"
          },
          {
            "name": "targetProgram",
            "type": "pubkey"
          },
          {
            "name": "sessionSigner",
            "type": "pubkey"
          },
          {
            "name": "feePayer",
            "type": "pubkey"
          },
          {
            "name": "validUntil",
            "type": "i64"
          }
        ]
      }
    }
  ]
};
