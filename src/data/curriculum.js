/**
 * "Topics to Fail At": the group's curriculum. Fifteen categories, ordered
 * roughly from beginner to advanced, each topic sized to be one evening's
 * focus. Ids are stable: saved sessions point at them, so rename the `name`
 * freely but never change an `id`.
 */

const cat = (id, name, topics) => ({
  id,
  name,
  topics: topics.map(([tid, tname]) => ({ id: `${id}.${tid}`, name: tname })),
});

export const CURRICULUM = [
  cat('foundations', 'Foundations & mindset', [
    ['yes-and', 'Yes, and / accepting offers'],
    ['listening', 'Listening & being present'],
    ['spontaneity', 'Spontaneity'],
    ['being-yourself', 'Being yourself / authenticity'],
    ['partner', 'Making your partner look good'],
    ['failing', 'Failing happily'],
    ['not-funny', 'Letting go of being funny'],
  ]),
  cat('scene', 'Scene fundamentals', [
    ['offers', 'Making & accepting offers'],
    ['platform', 'Establishing the platform (who/what/where)'],
    ['space-object', 'Space & object work'],
    ['heightening', 'Advancing & heightening'],
    ['game', 'Game of the scene'],
    ['initiations', 'Scene initiations'],
    ['editing', 'Editing / ending scenes'],
  ]),
  cat('character', 'Character', [
    ['building', 'Building characters'],
    ['emotion', 'Character from emotion'],
    ['pov', 'Point of view & opinions'],
    ['archetypes', 'Playing age & archetypes'],
    ['relationships', 'Character relationships'],
  ]),
  cat('status', 'Status', [
    ['high-low', 'High & low status'],
    ['shifts', 'Status shifts & transactions'],
    ['body-voice', 'Status through body & voice'],
  ]),
  cat('emotion', 'Emotion & relationship', [
    ['honesty', 'Emotional honesty / expression'],
    ['affected', 'Being affected'],
    ['relationships', 'Relationships'],
  ]),
  cat('narrative', 'Narrative & story', [
    ['structure', 'Story structure'],
    ['platform-tilt', 'Platform & tilt'],
    ['cause-effect', 'Cause & effect'],
    ['narrative-improv', 'Narrative improv'],
  ]),
  cat('longform', 'Long form', [
    ['scene-work', 'Scene work in long form'],
    ['harold', 'The Harold'],
    ['montage', 'Montage / other forms'],
    ['callbacks', 'Callbacks & connections'],
  ]),
  cat('shortform', 'Short form & games', [
    ['games', 'Games & formats'],
    ['theatresports', 'Theatresports / competitive formats'],
    ['hosting', 'Hosting & moderating'],
  ]),
  cat('physical', 'Physicality & movement', [
    ['commitment', 'Full-body commitment'],
    ['movement', 'Movement & dance'],
    ['silent', 'Silent / wordless scenes'],
  ]),
  cat('voice', 'Voice & music', [
    ['variety', 'Vocal variety'],
    ['singing', 'Singing & musical improv'],
    ['rhythm', 'Rhythm & sound'],
  ]),
  cat('language', 'Language & verbal skills', [
    ['gibberish', 'Gibberish'],
    ['wordplay', 'Wordplay & wit'],
    ['monologue', 'Monologue & storytelling'],
    ['accents', 'Accents & dialects'],
  ]),
  cat('genre', 'Genre & style', [
    ['genres', 'Playing genres'],
    ['period', 'Period & style'],
    ['parody', 'Pastiche & parody'],
  ]),
  cat('associative', 'Associative & abstract', [
    ['associative', 'Associative improv'],
    ['absurd', 'Absurd & abstract scenes'],
    ['dream', 'Dream logic'],
  ]),
  cat('ensemble', 'Ensemble & group skills', [
    ['group-mind', 'Group mind'],
    ['chorus', 'Group & chorus scenes'],
    ['trust', 'Trust'],
    ['tempo', 'Show rhythm & tempo'],
  ]),
  cat('performance', 'Performance & audience', [
    ['audience', 'Audience interaction & suggestions'],
    ['presence', 'Stage presence & commitment'],
    ['recovering', 'Recovering live'],
  ]),
];

export const CURRICULUM_TOPIC_IDS = CURRICULUM.flatMap((c) => c.topics.map((t) => t.id));
