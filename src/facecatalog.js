// The face sets: the reference portraits the photo faces are made from (tools/photofaces/README.md), as plain data (no
// three.js: it runs in Node and in the customiser's picker). Written by tools/photofaces/ft_catalog.py from the sources'
// list: edit that and run it again, not this file.
//
// A set is a people (a nationality of today, or one of three historical peoples): four men and four women, numbered left to
// right as in the source grid (`<set>-m1` .. `-m4`, `<set>-w1` .. `-w4`), each laid on the head atlas as its own albedo and
// normal map (assets/faces/<faceId>-albedo.jpg, -normal.png). `place`: where its people are from [latitude, longitude], for
// the nearest-set fallback (faceregions.js). `picks`: the man and the woman the master sheets drew close up (their maps are
// made from the sharper close-up); casting deals them no more often than the rest.

/** The sets' groups, in the order the pickers show them. */
export const FACE_GROUPS = {
  'europe': {
    'label': 'Europe',
    'labelZh': '欧洲'
  },
  'middleEastCentralAsia': {
    'label': 'Middle East & Central Asia',
    'labelZh': '中东与中亚'
  },
  'eastAsia': {
    'label': 'East Asia',
    'labelZh': '东亚'
  },
  'southeastAsia': {
    'label': 'Southeast Asia',
    'labelZh': '东南亚'
  },
  'africa': {
    'label': 'Africa',
    'labelZh': '非洲'
  },
  'americas': {
    'label': 'The Americas',
    'labelZh': '美洲'
  },
  'historical': {
    'label': 'Historical',
    'labelZh': '历史'
  }
};

/** The sets: { label, labelZh, group, place: [lat, lon], faces: { male: [ids], female: [ids] }, picks: { male, female } }. */
export const FACE_SETS = {
  'british': {
    'label': 'British',
    'labelZh': '英国人',
    'group': 'europe',
    'place': [
      52,
      -1
    ],
    'faces': {
      'male': [
        'british-m1',
        'british-m2',
        'british-m3',
        'british-m4'
      ],
      'female': [
        'british-w1',
        'british-w2',
        'british-w3',
        'british-w4'
      ]
    },
    'picks': {
      'male': 'british-m2',
      'female': 'british-w3'
    }
  },
  'dutch': {
    'label': 'Dutch',
    'labelZh': '荷兰人',
    'group': 'europe',
    'place': [
      52,
      5
    ],
    'faces': {
      'male': [
        'dutch-m1',
        'dutch-m2',
        'dutch-m3',
        'dutch-m4'
      ],
      'female': [
        'dutch-w1',
        'dutch-w2',
        'dutch-w3',
        'dutch-w4'
      ]
    },
    'picks': {
      'male': 'dutch-m2',
      'female': 'dutch-w3'
    }
  },
  'finnish': {
    'label': 'Finnish',
    'labelZh': '芬兰人',
    'group': 'europe',
    'place': [
      62,
      26
    ],
    'faces': {
      'male': [
        'finnish-m1',
        'finnish-m2',
        'finnish-m3',
        'finnish-m4'
      ],
      'female': [
        'finnish-w1',
        'finnish-w2',
        'finnish-w3',
        'finnish-w4'
      ]
    },
    'picks': {
      'male': 'finnish-m1',
      'female': 'finnish-w1'
    }
  },
  'french': {
    'label': 'French',
    'labelZh': '法国人',
    'group': 'europe',
    'place': [
      47,
      2
    ],
    'faces': {
      'male': [
        'french-m1',
        'french-m2',
        'french-m3',
        'french-m4'
      ],
      'female': [
        'french-w1',
        'french-w2',
        'french-w3',
        'french-w4'
      ]
    },
    'picks': {
      'male': 'french-m3',
      'female': 'french-w1'
    }
  },
  'german': {
    'label': 'German',
    'labelZh': '德国人',
    'group': 'europe',
    'place': [
      51,
      10
    ],
    'faces': {
      'male': [
        'german-m1',
        'german-m2',
        'german-m3',
        'german-m4'
      ],
      'female': [
        'german-w1',
        'german-w2',
        'german-w3',
        'german-w4'
      ]
    },
    'picks': {
      'male': 'german-m2',
      'female': 'german-w4'
    }
  },
  'irish': {
    'label': 'Irish',
    'labelZh': '爱尔兰人',
    'group': 'europe',
    'place': [
      53,
      -8
    ],
    'faces': {
      'male': [
        'irish-m1',
        'irish-m2',
        'irish-m3',
        'irish-m4'
      ],
      'female': [
        'irish-w1',
        'irish-w2',
        'irish-w3',
        'irish-w4'
      ]
    },
    'picks': {
      'male': 'irish-m2',
      'female': 'irish-w4'
    }
  },
  'russian': {
    'label': 'Russian',
    'labelZh': '俄罗斯人',
    'group': 'europe',
    'place': [
      56,
      38
    ],
    'faces': {
      'male': [
        'russian-m1',
        'russian-m2',
        'russian-m3',
        'russian-m4'
      ],
      'female': [
        'russian-w1',
        'russian-w2',
        'russian-w3',
        'russian-w4'
      ]
    },
    'picks': {
      'male': 'russian-m1',
      'female': 'russian-w4'
    }
  },
  'spanish': {
    'label': 'Spanish',
    'labelZh': '西班牙人',
    'group': 'europe',
    'place': [
      40,
      -4
    ],
    'faces': {
      'male': [
        'spanish-m1',
        'spanish-m2',
        'spanish-m3',
        'spanish-m4'
      ],
      'female': [
        'spanish-w1',
        'spanish-w2',
        'spanish-w3',
        'spanish-w4'
      ]
    },
    'picks': {
      'male': 'spanish-m3',
      'female': 'spanish-w2'
    }
  },
  'swedish': {
    'label': 'Swedish',
    'labelZh': '瑞典人',
    'group': 'europe',
    'place': [
      60,
      15
    ],
    'faces': {
      'male': [
        'swedish-m1',
        'swedish-m2',
        'swedish-m3',
        'swedish-m4'
      ],
      'female': [
        'swedish-w1',
        'swedish-w2',
        'swedish-w3',
        'swedish-w4'
      ]
    },
    'picks': {
      'male': 'swedish-m1',
      'female': 'swedish-w1'
    }
  },
  'swiss': {
    'label': 'Swiss',
    'labelZh': '瑞士人',
    'group': 'europe',
    'place': [
      47,
      8
    ],
    'faces': {
      'male': [
        'swiss-m1',
        'swiss-m2',
        'swiss-m3',
        'swiss-m4'
      ],
      'female': [
        'swiss-w1',
        'swiss-w2',
        'swiss-w3',
        'swiss-w4'
      ]
    },
    'picks': {
      'male': 'swiss-m1',
      'female': 'swiss-w4'
    }
  },
  'afghan': {
    'label': 'Afghan',
    'labelZh': '阿富汗人',
    'group': 'middleEastCentralAsia',
    'place': [
      34,
      66
    ],
    'faces': {
      'male': [
        'afghan-m1',
        'afghan-m2',
        'afghan-m3',
        'afghan-m4'
      ],
      'female': [
        'afghan-w1',
        'afghan-w2',
        'afghan-w3',
        'afghan-w4'
      ]
    },
    'picks': {
      'male': 'afghan-m3',
      'female': 'afghan-w1'
    }
  },
  'iranian': {
    'label': 'Iranian',
    'labelZh': '伊朗人',
    'group': 'middleEastCentralAsia',
    'place': [
      32,
      53
    ],
    'faces': {
      'male': [
        'iranian-m1',
        'iranian-m2',
        'iranian-m3',
        'iranian-m4'
      ],
      'female': [
        'iranian-w1',
        'iranian-w2',
        'iranian-w3',
        'iranian-w4'
      ]
    },
    'picks': {
      'male': 'iranian-m3',
      'female': 'iranian-w4'
    }
  },
  'uzbek': {
    'label': 'Uzbek',
    'labelZh': '乌兹别克人',
    'group': 'middleEastCentralAsia',
    'place': [
      41,
      64
    ],
    'faces': {
      'male': [
        'uzbek-m1',
        'uzbek-m2',
        'uzbek-m3',
        'uzbek-m4'
      ],
      'female': [
        'uzbek-w1',
        'uzbek-w2',
        'uzbek-w3',
        'uzbek-w4'
      ]
    },
    'picks': {
      'male': 'uzbek-m2',
      'female': 'uzbek-w2'
    }
  },
  'chinese': {
    'label': 'Chinese',
    'labelZh': '中国人',
    'group': 'eastAsia',
    'place': [
      35,
      110
    ],
    'faces': {
      'male': [
        'chinese-m1',
        'chinese-m2',
        'chinese-m3',
        'chinese-m4'
      ],
      'female': [
        'chinese-w1',
        'chinese-w2',
        'chinese-w3',
        'chinese-w4'
      ]
    },
    'picks': {
      'male': 'chinese-m2',
      'female': 'chinese-w2'
    }
  },
  'japanese': {
    'label': 'Japanese',
    'labelZh': '日本人',
    'group': 'eastAsia',
    'place': [
      36,
      138
    ],
    'faces': {
      'male': [
        'japanese-m1',
        'japanese-m2',
        'japanese-m3',
        'japanese-m4'
      ],
      'female': [
        'japanese-w1',
        'japanese-w2',
        'japanese-w3',
        'japanese-w4'
      ]
    },
    'picks': {
      'male': 'japanese-m2',
      'female': 'japanese-w4'
    }
  },
  'korean': {
    'label': 'Korean',
    'labelZh': '韩国人',
    'group': 'eastAsia',
    'place': [
      37,
      127
    ],
    'faces': {
      'male': [
        'korean-m1',
        'korean-m2',
        'korean-m3',
        'korean-m4'
      ],
      'female': [
        'korean-w1',
        'korean-w2',
        'korean-w3',
        'korean-w4'
      ]
    },
    'picks': {
      'male': 'korean-m4',
      'female': 'korean-w1'
    }
  },
  'mongolian': {
    'label': 'Mongolian',
    'labelZh': '蒙古人',
    'group': 'eastAsia',
    'place': [
      47,
      105
    ],
    'faces': {
      'male': [
        'mongolian-m1',
        'mongolian-m2',
        'mongolian-m3',
        'mongolian-m4'
      ],
      'female': [
        'mongolian-w1',
        'mongolian-w2',
        'mongolian-w3',
        'mongolian-w4'
      ]
    },
    'picks': {
      'male': 'mongolian-m1',
      'female': 'mongolian-w4'
    }
  },
  'filipino': {
    'label': 'Filipino',
    'labelZh': '菲律宾人',
    'group': 'southeastAsia',
    'place': [
      13,
      122
    ],
    'faces': {
      'male': [
        'filipino-m1',
        'filipino-m2',
        'filipino-m3',
        'filipino-m4'
      ],
      'female': [
        'filipino-w1',
        'filipino-w2',
        'filipino-w3',
        'filipino-w4'
      ]
    },
    'picks': {
      'male': 'filipino-m3',
      'female': 'filipino-w3'
    }
  },
  'thai': {
    'label': 'Thai',
    'labelZh': '泰国人',
    'group': 'southeastAsia',
    'place': [
      15,
      101
    ],
    'faces': {
      'male': [
        'thai-m1',
        'thai-m2',
        'thai-m3',
        'thai-m4'
      ],
      'female': [
        'thai-w1',
        'thai-w2',
        'thai-w3',
        'thai-w4'
      ]
    },
    'picks': {
      'male': 'thai-m4',
      'female': 'thai-w1'
    }
  },
  'blackSouthAfrican': {
    'label': 'Black South African',
    'labelZh': '南非黑人',
    'group': 'africa',
    'place': [
      -29,
      25
    ],
    'faces': {
      'male': [
        'blackSouthAfrican-m1',
        'blackSouthAfrican-m2',
        'blackSouthAfrican-m3',
        'blackSouthAfrican-m4'
      ],
      'female': [
        'blackSouthAfrican-w1',
        'blackSouthAfrican-w2',
        'blackSouthAfrican-w3',
        'blackSouthAfrican-w4'
      ]
    },
    'picks': {
      'male': 'blackSouthAfrican-m4',
      'female': 'blackSouthAfrican-w3'
    }
  },
  'ethiopian': {
    'label': 'Ethiopian',
    'labelZh': '埃塞俄比亚人',
    'group': 'africa',
    'place': [
      9,
      39
    ],
    'faces': {
      'male': [
        'ethiopian-m1',
        'ethiopian-m2',
        'ethiopian-m3',
        'ethiopian-m4'
      ],
      'female': [
        'ethiopian-w1',
        'ethiopian-w2',
        'ethiopian-w3',
        'ethiopian-w4'
      ]
    },
    'picks': {
      'male': 'ethiopian-m4',
      'female': 'ethiopian-w1'
    }
  },
  'westAfrican': {
    'label': 'West African',
    'labelZh': '西非人',
    'group': 'africa',
    'place': [
      8,
      -2
    ],
    'faces': {
      'male': [
        'westAfrican-m1',
        'westAfrican-m2',
        'westAfrican-m3',
        'westAfrican-m4'
      ],
      'female': [
        'westAfrican-w1',
        'westAfrican-w2',
        'westAfrican-w3',
        'westAfrican-w4'
      ]
    },
    'picks': {
      'male': 'westAfrican-m1',
      'female': 'westAfrican-w4'
    }
  },
  'africanAmerican': {
    'label': 'African American',
    'labelZh': '非裔美国人',
    'group': 'americas',
    'place': [
      33,
      -84
    ],
    'faces': {
      'male': [
        'africanAmerican-m1',
        'africanAmerican-m2',
        'africanAmerican-m3',
        'africanAmerican-m4'
      ],
      'female': [
        'africanAmerican-w1',
        'africanAmerican-w2',
        'africanAmerican-w3',
        'africanAmerican-w4'
      ]
    },
    'picks': {
      'male': 'africanAmerican-m4',
      'female': 'africanAmerican-w1'
    }
  },
  'mexican': {
    'label': 'Mexican',
    'labelZh': '墨西哥人',
    'group': 'americas',
    'place': [
      23,
      -102
    ],
    'faces': {
      'male': [
        'mexican-m1',
        'mexican-m2',
        'mexican-m3',
        'mexican-m4'
      ],
      'female': [
        'mexican-w1',
        'mexican-w2',
        'mexican-w3',
        'mexican-w4'
      ]
    },
    'picks': {
      'male': 'mexican-m4',
      'female': 'mexican-w4'
    }
  },
  'puertoRican': {
    'label': 'Puerto Rican',
    'labelZh': '波多黎各人',
    'group': 'americas',
    'place': [
      18,
      -66
    ],
    'faces': {
      'male': [
        'puertoRican-m1',
        'puertoRican-m2',
        'puertoRican-m3',
        'puertoRican-m4'
      ],
      'female': [
        'puertoRican-w1',
        'puertoRican-w2',
        'puertoRican-w3',
        'puertoRican-w4'
      ]
    },
    'picks': {
      'male': 'puertoRican-m1',
      'female': 'puertoRican-w4'
    }
  },
  'whiteAmerican': {
    'label': 'White American',
    'labelZh': '美国白人',
    'group': 'americas',
    'place': [
      39,
      -95
    ],
    'faces': {
      'male': [
        'whiteAmerican-m1',
        'whiteAmerican-m2',
        'whiteAmerican-m3',
        'whiteAmerican-m4'
      ],
      'female': [
        'whiteAmerican-w1',
        'whiteAmerican-w2',
        'whiteAmerican-w3',
        'whiteAmerican-w4'
      ]
    },
    'picks': {
      'male': 'whiteAmerican-m4',
      'female': 'whiteAmerican-w4'
    }
  },
  'graecoRoman': {
    'label': 'Graeco-Roman',
    'labelZh': '希腊罗马人',
    'group': 'historical',
    'place': [
      39,
      18
    ],
    'faces': {
      'male': [
        'graecoRoman-m1',
        'graecoRoman-m2',
        'graecoRoman-m3',
        'graecoRoman-m4'
      ],
      'female': [
        'graecoRoman-w1',
        'graecoRoman-w2',
        'graecoRoman-w3',
        'graecoRoman-w4'
      ]
    },
    'picks': {
      'male': 'graecoRoman-m2',
      'female': 'graecoRoman-w1'
    }
  },
  'jurchen': {
    'label': 'Jurchen',
    'labelZh': '女真人',
    'group': 'historical',
    'place': [
      45,
      127
    ],
    'faces': {
      'male': [
        'jurchen-m1',
        'jurchen-m2',
        'jurchen-m3',
        'jurchen-m4'
      ],
      'female': [
        'jurchen-w1',
        'jurchen-w2',
        'jurchen-w3',
        'jurchen-w4'
      ]
    },
    'picks': {
      'male': 'jurchen-m4',
      'female': 'jurchen-w3'
    }
  },
  'preColonialAndean': {
    'label': 'Pre-Colonial Andean',
    'labelZh': '前殖民安第斯人',
    'group': 'historical',
    'place': [
      -13.5,
      -72
    ],
    'faces': {
      'male': [
        'preColonialAndean-m1',
        'preColonialAndean-m2',
        'preColonialAndean-m3',
        'preColonialAndean-m4'
      ],
      'female': [
        'preColonialAndean-w1',
        'preColonialAndean-w2',
        'preColonialAndean-w3',
        'preColonialAndean-w4'
      ]
    },
    'picks': {
      'male': 'preColonialAndean-m3',
      'female': 'preColonialAndean-w1'
    }
  }
};

/** Every face's id, set by set, men then women. */
export const FACE_IDS = Object.values(FACE_SETS).flatMap((set) => [...set.faces.male, ...set.faces.female]);

/** The set a face id is of (null for an id that is not a face's). */
export function faceSetOf(faceId) {
  const match = /^(\w+)-[mw][1-4]$/.exec(String(faceId ?? ''));
  return match && FACE_SETS[match[1]] ? match[1] : null;
}

/** The sex of a face id's face. */
export const faceIdSex = (faceId) => (/-w[1-4]$/.test(String(faceId ?? '')) ? 'female' : 'male');

/** Great-circle distance between two places ([lat, lon], degrees), in radians. */
export function placeDistance(a, b) {
  const [lat1, lon1] = a.map((value) => (value * Math.PI) / 180);
  const [lat2, lon2] = b.map((value) => (value * Math.PI) / 180);
  const cosine = Math.sin(lat1) * Math.sin(lat2) + Math.cos(lat1) * Math.cos(lat2) * Math.cos(lon1 - lon2);
  return Math.acos(Math.min(1, Math.max(-1, cosine)));
}

/** The set whose place is nearest `place` ([lat, lon]), among `among` (set ids; all of them by default). */
export function nearestFaceSet(place, among = Object.keys(FACE_SETS)) {
  let best = null;
  for (const id of among) if (best === null || placeDistance(place, FACE_SETS[id].place) < placeDistance(place, FACE_SETS[best].place)) best = id;
  return best;
}
