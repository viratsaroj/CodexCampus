// Canonical college name map — normalises user-entered college names to a consistent display form.
// Keys are lowercase trimmed aliases. Values are the canonical stored form.
// Follows the same pattern as techNormalizer.js.
// Add new colleges here as the platform grows.

const COLLEGE_ALIASES = {
  // JSS Academy of Technical Education
  'jssate':                                                    'JSS Academy of Technical Education',
  'jssate noida':                                              'JSS Academy of Technical Education',
  'jss academy of technical education':                        'JSS Academy of Technical Education',
  'jss academy of technical education, noida':                 'JSS Academy of Technical Education',
  'jss academy':                                               'JSS Academy of Technical Education',
  'jss ate':                                                   'JSS Academy of Technical Education',
  'jss noida':                                                 'JSS Academy of Technical Education',

  // Raj Kumar Goel Institute of Technology, Ghaziabad
  'raj kumar goel institute of technology':                    'Raj Kumar Goel Institute of Technology, Ghaziabad',
  'raj kumar goel institute of technology ghaziabad':          'Raj Kumar Goel Institute of Technology, Ghaziabad',
  'raj kumar goel institute of technology, ghaziabad':         'Raj Kumar Goel Institute of Technology, Ghaziabad',
  'raj kumar goal institute of technology':                    'Raj Kumar Goel Institute of Technology, Ghaziabad',
  'raj kumar goal institute of technology ghaziabad':          'Raj Kumar Goel Institute of Technology, Ghaziabad',
  'raj kumar goal institute of technology, ghaziabad':         'Raj Kumar Goel Institute of Technology, Ghaziabad',
  'rkgit':                                                     'Raj Kumar Goel Institute of Technology, Ghaziabad',
  'rkgit ghaziabad':                                           'Raj Kumar Goel Institute of Technology, Ghaziabad',

  // Common generic aliases you may encounter — extend this list as needed
  'iit bombay':                                                'IIT Bombay',
  'indian institute of technology bombay':                     'IIT Bombay',
  'iit b':                                                     'IIT Bombay',

  'iit delhi':                                                 'IIT Delhi',
  'iit delhi, hauz khas':                                      'IIT Delhi',
  'indian institute of technology delhi':                      'IIT Delhi',
  'indian institute of technology delhi, hauz khas':           'IIT Delhi',
  'iitd':                                                      'IIT Delhi',

  'iit madras':                                    'IIT Madras',
  'indian institute of technology madras':         'IIT Madras',
  'iitm':                                          'IIT Madras',

  'nit trichy':                                    'NIT Tiruchirappalli',
  'nit tiruchirappalli':                           'NIT Tiruchirappalli',
  'national institute of technology trichy':       'NIT Tiruchirappalli',

  'bits pilani':                                   'BITS Pilani',
  'birla institute of technology and science':     'BITS Pilani',
  'bits':                                          'BITS Pilani',

  'vit vellore':                                   'VIT University',
  'vit university':                                'VIT University',
  'vellore institute of technology':               'VIT University',
  'vit':                                           'VIT University',

  'srm university':                                'SRM Institute of Science and Technology',
  'srm institute of science and technology':       'SRM Institute of Science and Technology',
  'srm':                                           'SRM Institute of Science and Technology',
  'srm ist':                                       'SRM Institute of Science and Technology',

  'amity university':                              'Amity University',
  'amity':                                         'Amity University',

  'lpu':                                           'Lovely Professional University',
  'lovely professional university':                'Lovely Professional University',

  'du':                                            'Delhi University',
  'delhi university':                              'Delhi University',
  'university of delhi':                           'Delhi University',

  'mumbai university':                             'University of Mumbai',
  'university of mumbai':                          'University of Mumbai',
  'mu':                                            'University of Mumbai',

  'pune university':                               'Savitribai Phule Pune University',
  'savitribai phule pune university':              'Savitribai Phule Pune University',
  'sppu':                                          'Savitribai Phule Pune University',
};

/**
 * Normalises a college name to its canonical form.
 * 1. Checks the alias map (case-insensitive, trimmed).
 * 2. Falls back to trimmed original input (preserves casing if unknown).
 *
 * @param {string} name - Raw college name from user input
 * @returns {string} Canonical college name
 */
const normalizeCollege = (name) => {
  if (!name || typeof name !== 'string') return name;
  const trimmed = name.trim();
  if (!trimmed) return trimmed;
  const key = trimmed.toLowerCase();
  return COLLEGE_ALIASES[key] ?? trimmed;
};

module.exports = { normalizeCollege };
