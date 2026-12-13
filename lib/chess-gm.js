const { createSquadService } = require('./chess-squad');

const gmService = createSquadService({
  tableName: 'chess_gm_members',
  squadLabel: 'GM Roster',
  defaultUsernames: [],
  maxMembers: 100,
  defaultCountry: null,
});

module.exports = {
  getGmUsernames: gmService.getUsernames,
  addGmUsernames: gmService.addUsernames,
  removeGmUsername: gmService.removeUsername,
  getGmReport: gmService.getReport,
};
