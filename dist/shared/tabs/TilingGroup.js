import { TabData } from "../../core/tabs/TabData.js";
const MIN_MEMBERS = 2;
function isLayout(value) {
  return value === "row" || value === "column";
}
function tilingOf(tab) {
  const tiling = TabData.extDataOf(tab)["tiling"];
  const usable = typeof tiling === "object" && tiling !== null && !Array.isArray(tiling);
  return usable && typeof tiling["id"] === "string" ? tiling : null;
}
function indexOf(member) {
  const index = member.tiling["index"];
  return typeof index === "number" ? index : Number.NaN;
}
function directionsAgree(node, layout) {
  if (typeof node === "number") {
    return true;
  }
  if (typeof node !== "object" || node === null) {
    return false;
  }
  const { direction, first, second } = node;
  return direction === layout && directionsAgree(first, layout) && directionsAgree(second, layout);
}
function windowAgrees(windowData, id, layout) {
  if (windowData === void 0) {
    return true;
  }
  let parsed;
  try {
    parsed = JSON.parse(windowData);
  } catch {
    return false;
  }
  const tiles = typeof parsed === "object" && parsed !== null ? parsed["tiles"] : void 0;
  if (typeof tiles !== "object" || tiles === null || !(id in tiles)) {
    return true;
  }
  return directionsAgree(tiles[id], layout);
}
function membersOf(id, tabs) {
  const members = [];
  for (const candidate of tabs) {
    const tiling = tilingOf(candidate);
    if (tiling?.["id"] === id && candidate.id !== void 0) {
      members.push({ tabId: candidate.id, tiling });
    }
  }
  return members.sort((left, right) => indexOf(left) - indexOf(right));
}
function templateOf(tiling) {
  const template = { ...tiling };
  delete template["index"];
  return template;
}
function isSound(members, layout) {
  const indexes = members.map(indexOf);
  return members.every((member) => member.tiling["layout"] === layout) && indexes.every(Number.isInteger) && new Set(indexes).size === indexes.length;
}
class TilingGroups {
  /**
   * @param tab A tab of the window.
   * @param tabs Every tab of the window.
   * @param windowData The `vivExtData` text of the window, where Vivaldi keeps the directions of each group.
   * @returns The group the tab belongs to, or null when it is in none or alone in it.
   */
  static of(tab, tabs, windowData) {
    const id = tilingOf(tab)?.["id"];
    if (typeof id !== "string") {
      return null;
    }
    const members = membersOf(id, tabs);
    if (members.length < MIN_MEMBERS) {
      return null;
    }
    const first = members[0]?.tiling ?? {};
    const layout = isLayout(first["layout"]) ? first["layout"] : "row";
    return {
      id,
      layout,
      tabs: members.map((member) => member.tabId),
      template: templateOf(first),
      plain: isSound(members, layout) && windowAgrees(windowData, id, layout)
    };
  }
}
export {
  TilingGroups
};
