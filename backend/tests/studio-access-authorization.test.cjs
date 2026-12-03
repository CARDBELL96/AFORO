const { randomUUID } = require('node:crypto');
const { studioRoute } = require('../dist/modules/catalog/infrastructure/studio-http');

test('un organizador sin membresía en la organización no puede asignar un operador', async () => {
  const assign = jest.fn();
  const requireRole = jest.fn().mockRejectedValue(Object.assign(new Error('Organización ajena'), { status: 403 }));
  const core = {
    accounts: { current: async () => ({ id: 'organizer', verified: true }) },
    organizations: { require: requireRole, addOperator: assign },
    studio: {},
    gates: { create: assign },
    access: {},
  };
  const organizationId = randomUUID();
  await expect(studioRoute('POST', '/api/v1/studio/assignments', 'session', core,
    async () => ({ organizationId }), new AbortController().signal)).rejects.toMatchObject({ status: 403 });
  expect(requireRole).toHaveBeenCalledWith(organizationId, 'organizer', 'ORGANIZER');
  expect(assign).not.toHaveBeenCalled();
});

test('la validación delega a Access únicamente con la asignación y membresía del operador', async () => {
  const scope = { id: randomUUID(), organizationId: randomUUID(), eventId: 'event', sectorId: 'sector' };
  const access = jest.fn();
  const requireRole = jest.fn().mockRejectedValue(Object.assign(new Error('Sin membresía'), { status: 403 }));
  const findScope = jest.fn().mockResolvedValue(scope);
  const core = {
    accounts: { current: async () => ({ id: 'operator', verified: true }) },
    organizations: { require: requireRole },
    studio: {},
    gates: { scope: findScope },
    access: { scan: access },
  };
  await expect(studioRoute('POST', '/api/v1/gate/scan', 'session', core,
    async () => ({ assignmentId: scope.id }), new AbortController().signal)).rejects.toMatchObject({ status: 403 });
  expect(findScope).toHaveBeenCalledWith('operator', scope.id);
  expect(requireRole).toHaveBeenCalledWith(scope.organizationId, 'operator', 'GATE_OPERATOR');
  expect(access).not.toHaveBeenCalled();
});
