/** Plain-words help shown behind the (i) buttons. */
export const APPROVAL_HELP = {
  levels: <>How many people must say yes before a request is approved.<br /><b>No approval needed:</b> approved as soon as it is made (gate passes only).<br /><b>One approver:</b> one person decides.<br /><b>Two approvers:</b> the usual approver decides first, then a final approver (for example HR) confirms. Both must say yes.</>,
  makerChecker: <><b>Maker-checker</b> is a safety check for money. The <b>maker</b> prepares something (for example finalises a payroll run or starts a payout). A <b>checker</b>, who must be a different person, reviews it and confirms. Nothing is paid until the checker confirms.</>,
  step1: <>Who can make the first decision. Anyone whose access role includes the permission shown can approve here. For team-based requests, managers only see their own team.</>,
  final: <>Used only with two approvers. After the first person approves, the request waits for someone in this group. The final approver must be a different person from the first.</>,
  owner: <>When on, the organization owner can approve at any step, including both steps of a two-approver request. Turn it off if the owner should follow the same rules as everyone else.</>,
  inProgress: <>Changing a setting affects only new requests. Requests already waiting keep the number of steps they started with.</>,
};
