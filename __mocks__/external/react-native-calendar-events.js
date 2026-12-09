const calendarEvents = {
  checkPermissions: jest.fn().mockResolvedValue('undetermined'),
  requestPermissions: jest.fn().mockResolvedValue('denied'),
  fetchAllEvents: jest.fn().mockResolvedValue([]),
  saveEvent: jest.fn().mockResolvedValue('mock-calendar-event-id'),
  removeEvent: jest.fn().mockResolvedValue(true),
};

module.exports = {
  __esModule: true,
  default: calendarEvents,
};
