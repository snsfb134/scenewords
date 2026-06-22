import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const draftPath = path.join(root, 'data', 'intern-extraction-draft.json');
const normalizedPath = path.join(root, 'data', 'intern-extraction-normalized.json');

const overrides = {
  'opening-life-and-work': {
    retired: {
      meaningKo: '은퇴한',
      contextMeaningKo: '직업에서 은퇴한 상태',
      relatedWords: ['retirement'],
      relatedChunks: ['keep moving'],
      usageExamples: ['I\'m retired, and my wife is dead.'],
      speakingUsefulness: 3,
    },
    retirement: {
      meaningKo: '은퇴',
      contextMeaningKo: '일을 그만두고 쉬는 생활',
      relatedWords: ['retired'],
      relatedChunks: ['keep moving'],
      usageExamples: ['Retirement is an ongoing, relentless effort in creativity.'],
      speakingUsefulness: 3,
    },
    novelty: {
      contextMeaningKo: '새로움에서 오는 신기함',
      usageExamples: ['At first, I enjoyed the novelty of it.'],
    },
    hooky: {
      contextMeaningKo: '일상이나 의무에서 잠깐 벗어난 느낌',
      usageExamples: ['It sort of felt like I was playing hooky.'],
    },
    miles: {
      contextMeaningKo: '거리 단위로 쓰는 마일',
      usageExamples: ['I used all the miles I had saved.'],
    },
    globe: {
      contextMeaningKo: '전 세계, 온 세상',
      relatedWords: ['world'],
      usageExamples: ['I traveled the globe.'],
    },
    creativity: {
      contextMeaningKo: '무언가를 새롭게 만들고 생각해내는 힘',
      usageExamples: ['Retirement is an ongoing, relentless effort in creativity.'],
    },
    contrary: {
      contextMeaningKo: '정반대의, 반대되는',
      usageExamples: ['Quite the contrary.'],
    },
    flyer: {
      contextMeaningKo: '가게나 행사를 알리는 전단지',
      usageExamples: ['I caught your flyer out of the corner of my eye.'],
    },
    application: {
      contextMeaningKo: '지원할 때 제출하는 지원서류',
      relatedWords: ['upload', 'interview'],
      usageExamples: ['You have to upload the application.'],
    },
    upload: {
      contextMeaningKo: '파일을 사이트나 서버에 올리다',
      relatedWords: ['application'],
      usageExamples: ['You have to upload the application.'],
    },
    challenging: {
      contextMeaningKo: '쉽지 않지만 도전할 만한',
      usageExamples: ['That could be challenging.'],
    },
  },
  'interview-and-first-meeting': {
    internship: {
      contextMeaningKo: '인턴으로 일하며 배우는 경험',
      relatedWords: ['interview', 'senior'],
      usageExamples: ['We are hiring senior interns.'],
    },
    qualified: {
      meaningKo: '자격이 충분한, 적합한',
      contextMeaningKo: '조건과 자격을 충분히 갖춘',
      relatedWords: ['overqualified'],
      usageExamples: ['You are clearly more than qualified for this job.'],
    },
    overqualified: {
      meaningKo: '과분할 정도로 자격이 높은',
      contextMeaningKo: '직무보다 경력이나 자격이 지나치게 많은',
      relatedWords: ['qualified', 'senior'],
      usageExamples: ['You are actually way overqualified.'],
    },
    prompt: {
      contextMeaningKo: '제시간에 맞는, 늦지 않는',
      usageExamples: ['I always try to be prompt.'],
    },
    profile: {
      contextMeaningKo: '사람이나 계정을 소개하는 정보',
      relatedWords: ['interview'],
      usageExamples: ['They want to see your profile.'],
    },
    interview: {
      contextMeaningKo: '채용 등을 위해 묻고 답하는 면접',
      relatedWords: ['appointment', 'profile'],
      usageExamples: ['There are going to be a couple of interviews today.'],
    },
    appointment: {
      contextMeaningKo: '미리 정한 약속이나 예약',
      relatedWords: ['interview'],
      usageExamples: ['Is now a good time to call your mom back?'],
    },
    senior: {
      contextMeaningKo: '나이가 많거나 경력이 더 많은',
      relatedWords: ['internship'],
      usageExamples: ['Senior interns.'],
    },
    research: {
      contextMeaningKo: '정보를 찾아 조사하는 일',
      usageExamples: ['I like to do my research first.'],
    },
    experience: {
      contextMeaningKo: '직접 겪으며 쌓은 경험',
      usageExamples: ['I have a lifetime of experience.'],
    },
    communication: {
      contextMeaningKo: '의사를 주고받는 소통',
      relatedWords: ['teamwork'],
      usageExamples: ['It is all about communication and teamwork.'],
    },
    teamwork: {
      contextMeaningKo: '함께 맞춰 일하는 협업',
      relatedWords: ['communication'],
      usageExamples: ['It is all about communication and teamwork.'],
    },
  },
  'first-days-at-work': {
    merchandising: {
      contextMeaningKo: '상품을 배치하고 판매 흐름을 짜는 일',
      relatedWords: ['inventory', 'shipping'],
      usageExamples: ['I was in merchandising.'],
    },
    vendor: {
      contextMeaningKo: '물건을 납품하는 공급업체',
      relatedWords: ['shipping'],
      usageExamples: ['I need to call the vendor.'],
    },
    jacket: {
      contextMeaningKo: '상의 겉옷',
      usageExamples: ['The jacket should be navy.'],
    },
    cleaner: {
      contextMeaningKo: '청소나 세척에 쓰는 세정제',
      usageExamples: [],
    },
    startup: {
      contextMeaningKo: '새로 시작한 회사',
      relatedWords: ['inventory', 'shipping'],
      usageExamples: ['It is a startup.'],
    },
    inventory: {
      contextMeaningKo: '보유하고 있는 재고',
      relatedWords: ['shipping', 'vendor'],
      usageExamples: ['Inventory is stuck in the warehouse.'],
    },
    shipping: {
      contextMeaningKo: '상품을 보내는 배송',
      relatedWords: ['inventory', 'vendor'],
      usageExamples: ['Shipping is delayed.'],
    },
    programming: {
      contextMeaningKo: '프로그램 코드를 작성하는 일',
      usageExamples: ['I have no idea how programming works.'],
    },
    briefcase: {
      contextMeaningKo: '서류를 넣는 업무용 가방',
      usageExamples: [],
    },
    masseuse: {
      meaningKo: '마사지사',
      contextMeaningKo: '마사지를 해주는 사람',
      usageExamples: [],
    },
  },
};

function deepClone(value) {
  return JSON.parse(JSON.stringify(value));
}

function applyOverrides(data) {
  const next = deepClone(data);

  for (const lesson of next.lessons ?? []) {
    const lessonOverrides = overrides[lesson.lessonSlug];
    if (!lessonOverrides) continue;

    for (const item of lesson.wordItems ?? []) {
      const override = lessonOverrides[item.text];
      if (!override) continue;
      Object.assign(item, override);
    }
  }

  return next;
}

async function main() {
  const draft = JSON.parse(await readFile(draftPath, 'utf8'));
  const normalized = JSON.parse(await readFile(normalizedPath, 'utf8'));

  const curatedDraft = applyOverrides(draft);
  const curatedNormalized = applyOverrides(normalized);

  await writeFile(draftPath, `${JSON.stringify(curatedDraft, null, 2)}\n`, 'utf8');
  await writeFile(normalizedPath, `${JSON.stringify(curatedNormalized, null, 2)}\n`, 'utf8');

  const wordCount = Object.values(overrides).reduce(
    (sum, lesson) => sum + Object.keys(lesson).length,
    0,
  );

  console.log(`[curate] updated ${wordCount} word items`);
}

main().catch((error) => {
  console.error('[curate] failed');
  console.error(error);
  process.exitCode = 1;
});
