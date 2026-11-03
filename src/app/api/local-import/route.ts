import {importedWorkspace} from '../../../../server/import-workspace';
// Export builds contain a 404 only. Real data is served by the authenticated Worker.
export const dynamic='force-static';
export function GET(){if(process.env.NODE_ENV!=='development')return new Response('Not found',{status:404});return Response.json(importedWorkspace(),{headers:{'Cache-Control':'no-store'}});}
