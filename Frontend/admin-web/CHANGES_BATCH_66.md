# Batch 66 (admin-web)

Team structure: nested teams inside a big team
- When a manager has more than 8 people, their team shows as a grid in a dashed box. If someone in that grid opened
  their own team (2-3+ people), that team was drawn inside one small grid cell: the lines spilled out of the box over
  the neighbours and the tree looked broken.
- Now people whose team is open get their own full-width row under the grid, inside the box, and the box grows to fit.
- Clicking a team button deep in the chart no longer shifts the canvas off-screen, and "Fit to screen" shows the whole
  tree again (it used to zoom out and leave the tree cut off at the top).

Files: src/pages/employees/OrgChart.tsx, src/pages/employees/orgchart.css

## 66b: Team structure redrawn as a connected diagram
- Replaced the CSS card tree and the "big team" grid box with our own layout: every card is placed by the layout and
  every reporting line is a smooth curved wire in one SVG layer, so each person is always joined to their manager,
  at any depth.
- Big teams (more than 8): people without an open team stack in even columns (about 5 high, up to 6 columns), each
  card wired to the manager through its column's line; people whose team is open sit beside the columns with their
  whole tree.
- Fluid: cards and wires glide to their new place when a team opens or closes; new cards fade in.
- Hover or keyboard focus on a person lights up their line up to the top and the lines to their own people, with a
  moving dash. Respects "reduce motion".
- Fit to screen, locate person, zoom and drag work as before.
