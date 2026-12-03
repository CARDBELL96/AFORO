export const accountRoutes = {
  registerAccount: { method:'POST', path:'/api/v1/identity/register' },
  loginAccount: { method:'POST', path:'/api/v1/identity/login' },
  logoutAccount: { method:'POST', path:'/api/v1/identity/logout' },
  renewAccount: { method:'POST', path:'/api/v1/identity/renew' },
  getProfile: { method:'GET', path:'/api/v1/identity/profile' },
  updateProfile: { method:'POST', path:'/api/v1/identity/profile' },
  changePassword: { method:'POST', path:'/api/v1/identity/change-password' },
  verifyEmail: { method:'POST', path:'/api/v1/identity/verify-email' },
  resendVerification: { method:'POST', path:'/api/v1/identity/resend-verification' },
  forgotPassword: { method:'POST', path:'/api/v1/identity/forgot-password' },
  resetPassword: { method:'POST', path:'/api/v1/identity/reset-password' },
} as const;
export type AccountOperation = keyof typeof accountRoutes;

export const routes = {
  ...accountRoutes,
  getHealth: { method: 'GET', path: '/health' },
  getCacheMetrics: { method: 'GET', path: '/metrics/cache' },
  getOpenApi: { method: 'GET', path: '/openapi.json' },
  showSwagger: { method: 'GET', path: '/docs' },
  listEvents: { method: 'GET', path: '/api/v1/catalog/events' },
  createDemoSession: { method: 'POST', path: '/api/v1/identity/demo-session' },
  quoteReservation: { method: 'POST', path: '/api/v1/reservations/quote' },
  holdReservation: { method: 'POST', path: '/api/v1/reservations/hold' },
  holdReservationAlias: { method: 'POST', path: '/api/v1/reservations' },
  approveDemoPayment: { method: 'POST', path: '/api/v1/payments/demo' },
  listMyTickets: { method: 'GET', path: '/api/v1/tickets/mine' },
  validateEntry: { method: 'POST', path: '/api/v1/access/validate-entry' },
  listOrganizations: { method: 'GET', path: '/api/v1/studio/organizations' },
  createOrganization: { method: 'POST', path: '/api/v1/studio/organizations' },
  getStudioWorkspace: { method: 'POST', path: '/api/v1/studio/workspace' },
  getStudioOperations: { method: 'POST', path: '/api/v1/studio/operations' },
  studioOrganizationSettings: { method:'POST', path:'/api/v1/studio/settings' },
  saveStudioVenue: { method: 'POST', path: '/api/v1/studio/venues' },
  saveStudioEvent: { method: 'POST', path: '/api/v1/studio/events' },
  publishStudioEvent: { method: 'POST', path: '/api/v1/studio/publish' },
  assignGateOperator: { method: 'POST', path: '/api/v1/studio/assignments' },
  listOrganizationMembers: { method: 'POST', path: '/api/v1/studio/team' },
  setOperatorSuspended: { method: 'POST', path: '/api/v1/studio/team/status' },
  listGateAssignments: { method: 'GET', path: '/api/v1/gate/assignments' },
  getGateHistory: { method: 'POST', path: '/api/v1/gate/history' },
  scanAssignedGate: { method: 'POST', path: '/api/v1/gate/scan' },
  listPublishedEvents: { method: 'GET', path: '/api/v1/catalog/published' },
  uploadStudioMedia: { method:'POST',path:'/api/v1/studio/media' },
  readStudioMedia: { method:'POST',path:'/api/v1/studio/media/read' },
  getPublicMedia: { method:'GET',path:'/api/v1/catalog/media' },
  studioAI0: { method: 'POST', path: '/api/v1/studio/ai/status' },
  studioAI1: { method: 'POST', path: '/api/v1/studio/ai/events/proposal' },
  studioAI2: { method: 'POST', path: '/api/v1/studio/ai/events/refine' },
  studioAI3: { method: 'POST', path: '/api/v1/studio/ai/venues/suggest' },
  studioAI4: { method: 'POST', path: '/api/v1/studio/ai/sales/insights' },
} as const;

export type OperationId = keyof typeof routes;
export const routeKey = (id: OperationId) => routes[id].method + ' ' + routes[id].path;

export const identifierPattern = /^[a-zA-Z0-9_-]{1,100}$/;
export const uuidPattern = /^[a-fA-F0-9]{8}(?:-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}$/;
export const ticketTokenPattern = /^[A-Za-z0-9_.-]{1,2000}$/;
export const operatorKeyMaxLength = 200;
export const jsonBodyMaxBytes = 16_384;
