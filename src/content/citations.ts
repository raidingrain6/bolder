// Bibliography for every technique in the app.
// RELEASE NOTE: compiled from the literature as known to the authors. Have a clinician or
// research librarian verify authors, years and titles before any public release.

export interface Citation {
  id: string
  authors: string
  year: number
  title: string
  source: string
}

const c = (id: string, authors: string, year: number, title: string, source: string): Citation => ({
  id, authors, year, title, source,
})

export const SOURCES = {
  clarkWells1995: c('clarkWells1995', 'Clark, D. M., & Wells, A.', 1995, 'A cognitive model of social phobia', 'In Heimberg et al. (Eds.), Social Phobia: Diagnosis, Assessment, and Treatment. Guilford Press'),
  clark2006: c('clark2006', 'Clark, D. M., et al.', 2006, 'Cognitive therapy versus exposure and applied relaxation in social phobia: A randomized controlled trial', 'Journal of Consulting and Clinical Psychology, 74(3), 568–578'),
  mayoWilson2014: c('mayoWilson2014', 'Mayo-Wilson, E., et al.', 2014, 'Psychological and pharmacological interventions for social anxiety disorder in adults: a systematic review and network meta-analysis', 'The Lancet Psychiatry, 1(5), 368–376'),
  nice2013: c('nice2013', 'National Institute for Health and Care Excellence', 2013, 'Social anxiety disorder: recognition, assessment and treatment (CG159)', 'NICE clinical guideline'),
  hofmann2007: c('hofmann2007', 'Hofmann, S. G.', 2007, 'Cognitive factors that maintain social anxiety disorder: A comprehensive model and its treatment implications', 'Cognitive Behaviour Therapy, 36(4), 193–209'),
  hope2010: c('hope2010', 'Hope, D. A., Heimberg, R. G., & Turk, C. L.', 2010, 'Managing Social Anxiety: A Cognitive-Behavioral Therapy Approach (2nd ed.)', 'Oxford University Press'),
  kessler2005: c('kessler2005', 'Kessler, R. C., et al.', 2005, 'Lifetime prevalence and age-of-onset distributions of DSM-IV disorders in the National Comorbidity Survey Replication', 'Archives of General Psychiatry, 62(6), 593–602'),
  stein2008: c('stein2008', 'Stein, M. B., & Stein, D. J.', 2008, 'Social anxiety disorder', 'The Lancet, 371(9618), 1115–1125'),
  wolpe1969: c('wolpe1969', 'Wolpe, J.', 1969, 'The Practice of Behavior Therapy', 'Pergamon Press'),
  craske2014: c('craske2014', 'Craske, M. G., Treanor, M., Conway, C. C., Zbozinek, T., & Vervliet, B.', 2014, 'Maximizing exposure therapy: An inhibitory learning approach', 'Behaviour Research and Therapy, 58, 10–23'),
  wells1995: c('wells1995', 'Wells, A., et al.', 1995, 'Social phobia: The role of in-situation safety behaviors in maintaining anxiety and negative beliefs', 'Behavior Therapy, 26(1), 153–161'),
  mcmanus2008: c('mcmanus2008', 'McManus, F., Sacadura, C., & Clark, D. M.', 2008, 'Why social anxiety persists: An experimental investigation of the role of safety behaviours as a maintaining factor', 'Journal of Behavior Therapy and Experimental Psychiatry, 39(2), 147–161'),
  fang2013: c('fang2013', 'Fang, A., Sawyer, A. T., Asnaani, A., & Hofmann, S. G.', 2013, 'Social mishap exposures for social anxiety disorder: An important treatment ingredient', 'Cognitive and Behavioral Practice, 20(2), 213–220'),
  wellsPapageorgiou1998: c('wellsPapageorgiou1998', 'Wells, A., & Papageorgiou, C.', 1998, 'Social phobia: Effects of external attention on anxiety, negative beliefs, and perspective taking', 'Behavior Therapy, 29(3), 357–370'),
  brozovich2008: c('brozovich2008', 'Brozovich, F., & Heimberg, R. G.', 2008, 'An analysis of post-event processing in social anxiety disorder', 'Clinical Psychology Review, 28(6), 891–903'),
  gilovich2000: c('gilovich2000', 'Gilovich, T., Medvec, V. H., & Savitsky, K.', 2000, 'The spotlight effect in social judgment', 'Journal of Personality and Social Psychology, 78(2), 211–222'),
  gilovich1998: c('gilovich1998', 'Gilovich, T., Savitsky, K., & Medvec, V. H.', 1998, 'The illusion of transparency', 'Journal of Personality and Social Psychology, 75(2), 332–346'),
  savitsky2003: c('savitsky2003', 'Savitsky, K., & Gilovich, T.', 2003, 'The illusion of transparency and the alleviation of speech anxiety', 'Journal of Experimental Social Psychology, 39(6), 618–625'),
  boothby2018: c('boothby2018', 'Boothby, E. J., Cooney, G., Sandstrom, G. M., & Clark, M. S.', 2018, 'The liking gap in conversations', 'Psychological Science, 29(11), 1742–1756'),
  epley2014: c('epley2014', 'Epley, N., & Schroeder, J.', 2014, 'Mistakenly seeking solitude', 'Journal of Experimental Psychology: General, 143(5), 1980–1999'),
  sandstrom2014: c('sandstrom2014', 'Sandstrom, G. M., & Dunn, E. W.', 2014, 'Is efficiency overrated? Minimal social interactions lead to belonging and positive affect', 'Social Psychological and Personality Science, 5(4), 437–442'),
  huang2017: c('huang2017', 'Huang, K., Yeomans, M., Brooks, A. W., Minson, J., & Gino, F.', 2017, 'It doesn’t hurt to ask: Question-asking increases liking', 'Journal of Personality and Social Psychology, 113(3), 430–452'),
  weger2014: c('weger2014', 'Weger, H., Castle Bell, G., Minei, E. M., & Robinson, M. C.', 2014, 'The relative effectiveness of active listening in initial interactions', 'International Journal of Listening, 28(1), 13–31'),
  collins1994: c('collins1994', 'Collins, N. L., & Miller, L. C.', 1994, 'Self-disclosure and liking: A meta-analytic review', 'Psychological Bulletin, 116(3), 457–475'),
  aron1997: c('aron1997', 'Aron, A., et al.', 1997, 'The experimental generation of interpersonal closeness', 'Personality and Social Psychology Bulletin, 23(4), 363–377'),
  binetti2016: c('binetti2016', 'Binetti, N., Harrison, C., Coutrot, A., Johnston, A., & Mareschal, I.', 2016, 'Pupil dilation as an index of preferred mutual gaze duration', 'Royal Society Open Science, 3(7), 160086'),
  hall2019: c('hall2019', 'Hall, J. A.', 2019, 'How many hours does it take to make a friend?', 'Journal of Social and Personal Relationships, 36(4), 1278–1296'),
  speed2018: c('speed2018', 'Speed, B. C., Goldstein, B. L., & Goldfried, M. R.', 2018, 'Assertiveness training: A forgotten evidence-based treatment', 'Clinical Psychology: Science and Practice, 25(1), e12216'),
  cuddy2018: c('cuddy2018', 'Cuddy, A. J. C., Schultz, S. J., & Fosse, N. E.', 2018, 'P-curving a more comprehensive body of research on postural feedback reveals clear evidential value for power-posing effects', 'Psychological Science, 29(4), 656–666'),
  ranehill2015: c('ranehill2015', 'Ranehill, E., et al.', 2015, 'Assessing the robustness of power posing: No effect on hormones and risk tolerance in a large sample of men and women', 'Psychological Science, 26(5), 653–656'),
  beck1979: c('beck1979', 'Beck, A. T., Rush, A. J., Shaw, B. F., & Emery, G.', 1979, 'Cognitive Therapy of Depression', 'Guilford Press'),
  burns1980: c('burns1980', 'Burns, D. D.', 1980, 'Feeling Good: The New Mood Therapy', 'William Morrow'),
  hayes2006: c('hayes2006', 'Hayes, S. C., Luoma, J. B., Bond, F. W., Masuda, A., & Lillis, J.', 2006, 'Acceptance and Commitment Therapy: Model, processes and outcomes', 'Behaviour Research and Therapy, 44(1), 1–25'),
  masuda2004: c('masuda2004', 'Masuda, A., Hayes, S. C., Sackett, C. F., & Twohig, M. P.', 2004, 'Cognitive defusion and self-relevant negative thoughts: Examining the impact of a ninety year old technique', 'Behaviour Research and Therapy, 42(4), 477–485'),
  harris2009: c('harris2009', 'Harris, R.', 2009, 'ACT Made Simple', 'New Harbinger'),
  goldin2010: c('goldin2010', 'Goldin, P. R., & Gross, J. J.', 2010, 'Effects of mindfulness-based stress reduction (MBSR) on emotion regulation in social anxiety disorder', 'Emotion, 10(1), 83–91'),
  neff2003: c('neff2003', 'Neff, K. D.', 2003, 'Self-compassion: An alternative conceptualization of a healthy attitude toward oneself', 'Self and Identity, 2(2), 85–101'),
  neffGermer2013: c('neffGermer2013', 'Neff, K. D., & Germer, C. K.', 2013, 'A pilot study and randomized controlled trial of the Mindful Self-Compassion program', 'Journal of Clinical Psychology, 69(1), 28–44'),
  breines2012: c('breines2012', 'Breines, J. G., & Chen, S.', 2012, 'Self-compassion increases self-improvement motivation', 'Personality and Social Psychology Bulletin, 38(9), 1133–1143'),
  zaccaro2018: c('zaccaro2018', 'Zaccaro, A., et al.', 2018, 'How breath-control can change your life: A systematic review on psycho-physiological correlates of slow breathing', 'Frontiers in Human Neuroscience, 12, 353'),
  balban2023: c('balban2023', 'Balban, M. Y., et al.', 2023, 'Brief structured respiration practices enhance mood and reduce physiological arousal', 'Cell Reports Medicine, 4(1), 100895'),
  linehan2015: c('linehan2015', 'Linehan, M. M.', 2015, 'DBT Skills Training Manual (2nd ed.)', 'Guilford Press'),
  dimidjian2006: c('dimidjian2006', 'Dimidjian, S., et al.', 2006, 'Randomized trial of behavioral activation, cognitive therapy, and antidepressant medication in the acute treatment of adults with major depression', 'Journal of Consulting and Clinical Psychology, 74(4), 658–670'),
  lally2010: c('lally2010', 'Lally, P., van Jaarsveld, C. H. M., Potts, H. W. W., & Wardle, J.', 2010, 'How are habits formed: Modelling habit formation in the real world', 'European Journal of Social Psychology, 40(6), 998–1009'),
  woodRunger2016: c('woodRunger2016', 'Wood, W., & Rünger, D.', 2016, 'Psychology of habit', 'Annual Review of Psychology, 67, 289–314'),
  gollwitzer2006: c('gollwitzer2006', 'Gollwitzer, P. M., & Sheeran, P.', 2006, 'Implementation intentions and goal achievement: A meta-analysis of effects and processes', 'Advances in Experimental Social Psychology, 38, 69–119'),
  fogg2019: c('fogg2019', 'Fogg, B. J.', 2019, 'Tiny Habits: The Small Changes That Change Everything', 'Houghton Mifflin Harcourt (popular book, not primary research)'),
  clear2018: c('clear2018', 'Clear, J.', 2018, 'Atomic Habits', 'Avery (popular synthesis, not primary research)'),
  ryanDeci2000: c('ryanDeci2000', 'Ryan, R. M., & Deci, E. L.', 2000, 'Self-determination theory and the facilitation of intrinsic motivation, social development, and well-being', 'American Psychologist, 55(1), 68–78'),
  beer2002: c('beer2002', 'Beer, J. S.', 2002, 'Implicit self-theories of shyness', 'Journal of Personality and Social Psychology, 83(4), 1009–1024'),
  yeager2019: c('yeager2019', 'Yeager, D. S., et al.', 2019, 'A national experiment reveals where a growth mindset improves achievement', 'Nature, 573, 364–369'),
  sisk2018: c('sisk2018', 'Sisk, V. F., Burgoyne, A. P., Sun, J., Butler, J. L., & Macnamara, B. N.', 2018, 'To what extent and under which circumstances are growth mind-sets important to academic achievement? Two meta-analyses', 'Psychological Science, 29(4), 549–571'),
  seligman2005: c('seligman2005', 'Seligman, M. E. P., Steen, T. A., Park, N., & Peterson, C.', 2005, 'Positive psychology progress: Empirical validation of interventions', 'American Psychologist, 60(5), 410–421'),
  andersson2014: c('andersson2014', 'Andersson, G., Cuijpers, P., Carlbring, P., Riper, H., & Hedman, E.', 2014, 'Guided Internet-based vs. face-to-face cognitive behavior therapy for psychiatric and somatic disorders: a systematic review and meta-analysis', 'World Psychiatry, 13(3), 288–295'),
} satisfies Record<string, Citation>

export type SourceId = keyof typeof SOURCES

export const ALL_SOURCES: Citation[] = Object.values(SOURCES).sort((a, b) => a.authors.localeCompare(b.authors))

export function formatCitation(s: Citation): string {
  return `${s.authors} (${s.year}). ${s.title}. ${s.source}.`
}

export function sources(...ids: SourceId[]): Citation[] {
  return ids.map((id) => SOURCES[id])
}
