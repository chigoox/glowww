// lib/firebase.js points at the real project, so a test that reaches it would
// read and write live data. No test may open a connection.
const net = require('net');

net.Socket.prototype.connect = function connect() {
  throw new Error('Tests must not use the network');
};
