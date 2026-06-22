type SceneTranslationInput = {
  sceneKo?: string | null;
  exampleKo?: string | null;
  originalLine?: string | null;
  exampleEn?: string | null;
  contextMeaningKo?: string | null;
  meaningKo?: string | null;
  word?: string | null;
};

const EXACT_HINTS: Array<[RegExp, string]> = [
  [/well,\s*i'?m retired,\s*and my wife is dead/i, '저는 은퇴했고, 아내도 세상을 떠났습니다. 상상하실 수 있듯이 시간이 많이 남게 됐죠.'],
  [/i'?m retired,\s*and my wife is dead/i, '저는 은퇴했고, 아내도 세상을 떠났습니다. 상상하실 수 있듯이 시간이 많이 남게 됐죠.'],
  [
    /ongoing,\s*relentless effort in creativity/i,
    '은퇴 생활이란 끊임없이 창의성을 이어가야 하는 일이에요.',
  ],
  [/at first,\s*i admit i enjoyed the novelty of it/i, '처음엔 솔직히 그 새로움이 꽤 재미있었어요.'],
  [/sort of felt like i was playing hooky/i, '마치 학교를 땡땡이치는 기분이었죠.'],
  [/i used all the miles i'd saved and traveled the globe/i, '저축해 둔 마일리지를 전부 써서 세계 곳곳을 다녔습니다.'],
  [
    /the nowhere-to-be thing hit me like a ton of bricks/i,
    '문제는 어디를 가든 집에 돌아오면 “갈 곳이 없다”는 허전함이 벽돌처럼 확 밀려왔다는 겁니다.',
  ],
  [/the key to this whole deal was to keep moving/i, '이 모든 일의 핵심은 계속 움직이는 것이라는 걸 깨달았습니다.'],
  [/get up, get out of the house, and go somewhere/i, '일어나서 집 밖으로 나가 어디든 가야 합니다.'],
  [/come rain or shine,\s*i'?m at my starbucks by 7:15/i, '비가 오든 해가 뜨든, 저는 7시 15분이면 스타벅스에 있습니다.'],
  [/and then,\s*of course,\s*there are the funerals/i, '그리고 당연히 장례식도 많았죠.'],
  [/so many more than i could imagine/i, '상상했던 것보다 훨씬 많았어요.'],
  [/seniors,\s*be an intern/i, '시니어들, 인턴이 되어보세요.'],
  [/seniors in high school or college/i, '고등학교나 대학의 졸업반 학생들이요?'],
  [/applicants must be over 65 years of age/i, '지원자는 만 65세 이상이어야 합니다.'],
  [/have organizational skills/i, '조직적으로 일할 수 있어야 합니다.'],
  [/they bought one of those old factories in red hook/i, '그들은 레드 훅에 있는 오래된 공장들 중 하나를 샀어요.'],
  [/my daughter says they sell clothes on the internet/i, '제 딸 말로는 그들이 인터넷으로 옷을 판대요.'],
  [/how that works, i have no idea/i, '그게 어떻게 돌아가는지는 전혀 모르겠어요.'],
  [/can't explain it, but it makes me feel part of something/i, '잘 설명할 순 없지만, 무언가에 속한 느낌이 들어요.'],
  [/you name it/i, '뭐든 말해보세요.'],
  [/don't get me wrong/i, '오해하지 마요.'],
  [/to be honest/i, '솔직히 말하면'],
  [/some time on my hands/i, '시간이 좀 남게 됐죠.'],
  [/playing hooky/i, '마치 학교를 땡땡이치는 기분이었죠.'],
  [/hit me like a ton of bricks/i, '벽돌처럼 확 밀려왔습니다.'],
  [/come rain or shine/i, '비가 오든 해가 뜨든'],
  [/don't talk figures with them/i, '그들과는 숫자 얘기는 하지 마.'],
  [/how do i spend the rest of my days/i, '남은 날들을 어떻게 보내야 하지?'],
  [/you name it/i, '뭐든 말해 보세요.'],
  [/golf, books, movies, pinochle/i, '골프, 책, 영화, 피노클 카드게임.'],
  [
    /tried yoga, learned to cook, bought some plants, took classes in mandarin/i,
    '요가도 해보고, 요리도 배우고, 식물도 사고, 중국어 수업도 들었어요.',
  ],
  [/can't explain it, but it makes me feel part of something/i, '잘 설명할 순 없지만, 무언가에 속한 느낌이 들어요.'],
  [/i just know there's a hole in my life, and i need to fill it/i, '그냥 제 삶에 구멍이 뚫린 것 같아서, 그걸 채워야 한다는 걸 알아요.'],
  [/^believe me, i've tried everything[.”"]?$/i, '믿어줘요, 전 정말 다 해봤어요.'],
];

function isGoodExistingHint(text: string) {
  const compact = text.trim();
  if (!compact) return false;
  if (/느낌으로 쓰임|의미로 쓰임|뜻으로 쓰임|문맥에서 현재 빈칸|장면 해석을 불러오는 중|문맥 해석을 불러오는 중/i.test(compact)) {
    return false;
  }
  return true;
}

function normalizeSentence(text: string) {
  return text.replace(/\s+/g, ' ').replace(/\s+,/g, ',').trim();
}

function translateSourceSentence(sentence: string): string {
  const compact = normalizeSentence(sentence);
  if (!compact) return '';

  const quoted = compact.match(/"([^"]{4,180})"|“([^”]{4,180})”/)?.[1] ?? compact.match(/"([^"]{4,180})"|“([^”]{4,180})”/)?.[2];
  if (quoted) {
    const quotedTranslation = translateSourceSentence(quoted);
    if (quotedTranslation) {
      return quotedTranslation;
    }
  }

  const translationLead = compact.match(/^translation[,:\s]+["“”'']?(.+)$/i);
  if (translationLead) {
    const inner = translationLead[1].replace(/[”"]+$/, '').trim();
    const innerTranslation = translateSourceSentence(inner);
    if (innerTranslation) {
      return innerTranslation;
    }
  }

  for (const [pattern, translation] of EXACT_HINTS) {
    if (pattern.test(compact.toLowerCase())) {
      return translation;
    }
  }

  const talkMatch = compact.match(/^don't talk ([^.?!]+?) with them\.?$/i);
  if (talkMatch) {
    return `그들과는 ${talkMatch[1].trim()} 얘기는 하지 마.`;
  }

  return '';
}

export function buildSceneTranslationHint(input: SceneTranslationInput) {
  const directHints = [input.sceneKo, input.exampleKo, input.contextMeaningKo]
    .filter((value): value is string => Boolean(value))
    .map((value) => value.trim())
    .filter(isGoodExistingHint);

  if (directHints.length > 0) {
    return directHints[0];
  }

  const source = normalizeSentence(input.originalLine?.trim() || input.exampleEn?.trim() || '');
  if (!source) {
    return '장면 해석을 불러오는 중입니다.';
  }

  const normalizedSource = source.replace(/[“”]/g, '"');
  if (/^translation[,:\s]+/i.test(normalizedSource)) {
    const translationLead = normalizedSource.match(/^translation[,:\s]+(.+)$/i);
    if (translationLead) {
      const quoted = translationLead[1].match(/"([^"]{4,180})"/)?.[1];
      if (quoted) {
        const quotedTranslation = translateSourceSentence(quoted);
        if (quotedTranslation) {
          return quotedTranslation;
        }
      }
    }
  }

  const sentenceParts = source
    .split(/(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter(Boolean);

  const translatedParts = sentenceParts
    .map((part) => translateSourceSentence(part))
    .filter(Boolean);

  if (translatedParts.length > 0) {
    return translatedParts.join(' ');
  }

  const fallbackMeaning = input.meaningKo?.trim();
  if (fallbackMeaning) {
    return fallbackMeaning;
  }

  return '문장 해석을 불러오는 중입니다.';
}
