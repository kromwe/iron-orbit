# Campaign progression and strategic recovery

Iron Orbit begins with XR-01 Vanguard. Completing or skipping the introductory operation adds S-13 Shiverveil once. The opening operation uses the existing Highlands farmland artwork and is separate from the 115 required Campaign missions. Defeat returns to the briefing for another attempt.

| Accomplishment | Chassis received |
| --- | --- |
| 1 operationally completed sector | M-06 Ridgehammer |
| 3 operationally completed sectors | A-77 Horizon Pike |
| 5 operationally completed sectors | H-09 Gravemast |
| 8 operationally completed sectors | D-88 Dreadmass |

Award definitions in `campaignProgressionRules` declare the starting roster, the training reward, sector milestones and acquired-unit capability descriptions. A sector counts once all its operations are resolved, including any unsuccessful one-time operations. Individual operations do not grant a chassis directly. The approved two-column campaign report shows operation results on the left and each new unit’s assembled artwork, model, tactical class and capabilities on the right. Its waveform tracks the existing Kristin queue. Kristin uses one reusable acquisition recording. Skipping training uses the existing strategic notification and announces the same award.

Briefing and reserve selection show owned units in acquisition order. The post-mission recovery report shows eligible lost units in that order. Briefing and reserve screens share the approved translucent cyan roster and gold selection brackets. Damaged units show battle damage, current and maximum armour, and a segmented armour indicator. Wreck artwork and the OUT OF COMMISSION label identify lost units. Recommissioning restores the same roster position. Saved ownership, armament, equipment and damage remain attached to the individual chassis. Older campaigns keep their recorded units, order and losses.

Each successful one-time operation earns one recovery material. A planetary refit earns one. All objectives on the planet must be resolved and at least one must have succeeded. Closing all operations in a sector earns two as a progression milestone. Recommissioning costs seven for light, nine for medium, thirteen for heavy and sixteen for superheavy. A medium unit typically requires several local accomplishments or a sector result. Battlefield Scavenger recovery remains separate. After the debrief and any acquisition, choose a lost chassis and allocate available materials. Apply Salvage spends up to that chassis’s remaining cost. Continue is available when the balance is exhausted or all eligible chassis are operational. Surplus carries forward automatically. Reconstruction progress persists and changes the artwork at 25%, 50% and 100%. Completion restores the standard loadout. A pending recovery report and the remaining balance save together. Legacy workshop saves open Galactic Operations with their balances intact. Recovery is unavailable after terminal defeat.

## Navigation and prerequisites

Choose unfinished systems, planets and ordinary missions in any order. Threat is an estimate only. A locked base displays its outstanding planet-, system- or sector-level prerequisites. A failed one-time opportunity satisfies a requirement to resolve that objective, while a required assault still needs victory. After an operation, focus returns to a playable mission on the same planet when possible, then the system or sector. A world waiting on an assault prerequisite stays visible. Navigation alone grants no refit, materials or chassis. Victory credit and liberation announcements require success. Failed one-time operations still count toward campaign completion. Maps retain their muted names and render their progress segments in neutral gray. An amber lock can be inspected without opening the next map or briefing.

## Regional ground support

Scheduled ground vehicles use a separate deterministic draw from enemy chassis,
air support and reinforcement timing. Low-threat operations can receive a
single Scouter or occasional Barrage. Moderate operations can introduce Ramparts and
occasionally a second vehicle. Among vehicle formations from factions that can field it,
Barrage is occasional at Low and Moderate threat, common at High and Severe threat,
and very common at Extreme threat. A separate type draw preserves the existing
formation counts and owning factions. Faction doctrine still affects type weights,
and formations avoid repeat Barrages when another vehicle is available. The threat
estimator uses its original allowance. Save migration updates unplayed type plans
without changing completed missions, the active tactical formation or existing slot counts.

Arcade can deploy Barrage starting in battle two. Its selection weight is 50% higher
than its prior doctrine weight in eligible encounters. Encounter counts and fortress
composition use the existing rules.

## Opening training briefing

The Combat Computer welcomes you when you start a new Campaign, then explains how to reopen the colony’s supply route. Deploy becomes available when both recordings finish. Resuming a saved Campaign or retrying the first wave plays only the mission orders. With voice muted or audio unavailable, the written briefing provides the objective. Skip Training remains available throughout the introduction.

## Roster artwork

Unit cards fit the assembled weapon and chassis to the available card space. A wider lineup reduces the presentation scale. Wrecks and partial reconstruction share the standing unit’s ground line and show successive stages of the same unit.

## Guided controls

A pulsing gold outline marks the current training control while the rest of the panel stays at normal brightness. Press A to engage it. Opening Tactical Stores and using the indicated item take separate presses. Jump previews the suggested landing for confirmation. Aim orbital support manually. In Tactical Stores it moves from the inventory card to the item required by the lesson. Guidance follows completed actions even with Combat Computer audio muted. Reduced motion uses a static gold outline and glow. The Vanguard mobility exercise highlights a landing beyond an obstacle, then teaches firing after touchdown, recharge and Hover.

## Checkpoints and playtesting

The Campaign snapshot saves the current training wave, any training-only carryover, tutorial status, ownership, losses, recovery balances, reward claims and terminal status together. A manual tactical checkpoint includes the in-progress tutorial battle when applicable. Older campaigns receive all previously available chassis and retain recorded losses. Unknown historical eliminations are identified as such.

- After the final training victory, refresh the results and verify the report retains its artwork, single reward and Continue action. Resume the autosave in a fresh session and verify the campaign opens Galactic Operations with the acquired unit.
- Start two fresh campaigns. Fight the tutorial in one and skip in the other. Verify each grants the same second chassis once. Lose the introduction and verify the retry path.
- Resolve sectors in different orders, including sectors with an unsuccessful one-time operation. Check the 1, 3, 5 and 8 sector awards, the absence of routine rewards, the acquisition card and its single announcement. Verify unowned units are absent and out-of-commission units cannot deploy.
- Win one opportunity and fail another. Check the report, destination returned to, material balance and unavailable failed marker after restart.
- Lose a chassis and liberate a planet. Verify refit repairs surviving chassis only. After planetary liberation, apply materials one at a time, up to two per disabled chassis. Resume during allocation and verify the existing count and limit. Continue building at a later planetary refit. Unspent materials stay in the strategic pool.
- Inspect Campaign victory and defeat, Arcade intermediate and final reports at 1280 × 800. Verify controller confirmation, terminal B guards and Resume behavior.

A fortress already deployed in a pre-BUILD 0173 tactical save can record its victory when the previous system rules allowed that deployment. This follows the restored battle through another tactical save or the pending ammunition upgrade choice. A strategic save or new briefing still uses the current prerequisite rules. The restored battle applies its result, earned rewards and any eligible refit once.

During Campaign narration, the deployment control reads **BRIEFING IN PROGRESS**. When narration or the text fallback finishes, **Ⓐ DEPLOY** is available for an operational selection. The selected unit shows its individual Tactical Stores under the armour bar.

## Guided colonial defense

| Wave | Confirmed gameplay actions |
| --- | --- |
| Colonial Distress Call | Adjust elevation and power with Rail Mortar selected, then fire. Watch the hostile relocate and correct your aim before destroying it. The Scavenger automatically launches and replenishes a spent supply. |
| Recover Combat Systems | Select and fire a finite-ammunition weapon. Open Tactical Stores, repair armour and activate a shield. Authorize emergency resupply and take turns until the delivery completes. Jump and fire from the hover. |
| Intercept the Scout | Aim at and destroy a Scouter. |
| Defend the Settlement | Observe an actual friendly or neutral fire warning, then take a clear shot at the raider. Eligible allied kills can feed the normal salvage queue. |
| Orbital Fire Support | Orbital Strike unlocks here at full charge. Target the raider and complete a successful strike. |
| Liberate the Colony | Engage a ground formation with normal turns and controls. The final report explains persistence and displays the Shiverveil reward. |

The cockpit shows one instruction beside the controls and gives the relevant control a gold highlight. The text remains available when voice is muted. The Vanguard uses its existing vertical hover and automatic landing. Guidance shields the practice scenario from premature termination. The final wave uses normal combat behavior.

Save a settled tactical position from Pause. BUILD 0177 checkpoints preserve the current guided step and the original firing solution during retargeting. An opening BUILD 0176 Rail Mortar selection checkpoint advances to elevation. A BUILD 0175 tactical training checkpoint reopens the briefing for its existing wave so the wave can deploy with the revised setup. Completed training, acquired chassis and strategic campaign data retain their existing representation.

### Recovery controls

The recovery screen highlights the first eligible unit and focuses Apply Salvage. Use the left stick, D-pad or arrow keys to choose another recipient while keeping the action focused. Clicking or tapping a card selects it. Each allocation saves immediately. Continue receives focus once there is nothing left to allocate, and any surplus carries forward.

Training uses gold corners and chevrons around the active cockpit control and a brief green confirmation after success. The Combat Computer can repeat the current instruction once after 12 seconds of actionable inactivity. Paused or blocked combat does not count toward the wait. Muted audio leaves the visual guidance available. Reduced motion keeps the cue static.

After training, Galactic Operations initially highlights an available Low-threat sector. Ties favor a lower peak threat. Later visits retain the selected sector.
