const { createSquadService } = require('./chess-squad');

const DEFAULT_DIMOND_USERNAMES = [
  'bigfishbd',
  'cmsujan',
  'gm-shahin',
  'dorrmannt',
  'zoroda1',
  'md_seyam_mm',
  'tanvir-azad-siam',
  'abdullah-al-sumon',
  'marufbroh',
  'shaariful',
  'ushaching',
  'tanhimchy911',
];

const dimondService = createSquadService({
  tableName: 'chess_dimond_members',
  squadLabel: 'Diamond Squad',
  defaultUsernames: DEFAULT_DIMOND_USERNAMES,
  maxMembers: 40,
  defaultCountry: 'BD',
});

module.exports = {
  DEFAULT_DIMOND_USERNAMES,
  getDimondUsernames: dimondService.getUsernames,
  addDimondUsernames: dimondService.addUsernames,
  removeDimondUsername: dimondService.removeUsername,
  getDimondReport: dimondService.getReport,
};
