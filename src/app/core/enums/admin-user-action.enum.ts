// What an admin can do with a user (POST /admin/users/:id/<action>).
export enum AdminUserAction {
  Block = 'block',
  Unblock = 'unblock',
  Promote = 'promote',
  Demote = 'demote',
}
