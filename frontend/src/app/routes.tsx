// Map each workspace URL to a view. Add navigation in Shell.tsx when adding a new top-level route.

import type { RouteObject } from 'react-router';
import { Analytics } from '../views/Analytics';
import { Audit } from '../views/Audit';
import { Dashboard } from '../views/Dashboard';
import { Facilities, FacilityDetail } from '../views/Facilities';
import { History } from '../views/History';
import { Learning } from '../views/Learning';
import { OperatorView } from '../views/Operator';
import { ProposalDetail } from '../views/ProposalDetail';
import { Queue } from '../views/Queue';
import { RunDetail, Runs } from '../views/Runs';
import { Blank } from '../ui/kit';
import { Shell } from './Shell';

export const routes: RouteObject[] = [{ element: <Shell />, children: [
  { index: true, element: <Dashboard /> }, { path: 'queue', element: <Queue /> }, { path: 'proposals/:id', element: <ProposalDetail /> },
  { path: 'facilities', element: <Facilities /> }, { path: 'facilities/:id', element: <FacilityDetail /> }, { path: 'history', element: <History /> },
  { path: 'runs', element: <Runs /> }, { path: 'runs/:id', element: <RunDetail /> }, { path: 'audit', element: <Audit /> },
  { path: 'analytics', element: <Analytics /> }, { path: 'learning', element: <Learning /> }, { path: 'operator', element: <OperatorView /> },
  { path: '*', element: <div className="glass card"><Blank icon="pin" title="No view at this address">Choose a view from the menu.</Blank></div> },
] }];
