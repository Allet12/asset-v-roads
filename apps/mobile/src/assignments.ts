export const assignmentStatuses = ['Assigned', 'In Progress', 'Submitted', 'Returned', 'Cancelled'] as const;
export type AssignmentStatus = typeof assignmentStatuses[number];
export type Assignment = {
  id: string; asset_id: string; assignee_id: string; assigned_by: string;
  status: AssignmentStatus; due_at: string | null; notes: string | null;
  created_at: string; updated_at: string;
  roadTag: string | null; roadName: string | null; assigneeName: string | null;
};
export function assignmentTransitions(role: string, userId: string, item: Assignment): AssignmentStatus[] {
  if (['System Administrator', 'Administrator'].includes(role)) {
    if (item.status === 'Assigned' || item.status === 'Returned') return ['Cancelled'];
    if (item.status === 'In Progress' || item.status === 'Submitted') return ['Returned', 'Cancelled'];
    return [];
  }
  if (item.assignee_id !== userId) return [];
  if (item.status === 'Assigned' || item.status === 'Returned') return ['In Progress'];
  return item.status === 'In Progress' ? ['Submitted'] : [];
}
export function canReadAssignments(role: string) {
  return ['System Administrator', 'Administrator', 'Asset Manager', 'Field Verifier', 'Supervisor / Approver'].includes(role);
}
