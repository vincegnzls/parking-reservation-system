import { Kind } from "graphql"
import type { GraphQLResolveInfo, SelectionSetNode } from "graphql"

/**
 * True when the current field's selection asks for `fieldName` directly or
 * through a fragment. `@skip` and `@include` are ignored, so the answer can be
 * a harmless false positive but never a false negative.
 */
export function selectsField(
  info: Pick<GraphQLResolveInfo, "fieldNodes" | "fragments">,
  fieldName: string
): boolean {
  const inSet = (selectionSet: SelectionSetNode | undefined): boolean =>
    (selectionSet?.selections ?? []).some((selection) => {
      if (selection.kind === Kind.FIELD) return selection.name.value === fieldName
      if (selection.kind === Kind.INLINE_FRAGMENT) return inSet(selection.selectionSet)
      return inSet(info.fragments[selection.name.value]?.selectionSet)
    })
  return info.fieldNodes.some((node) => inSet(node.selectionSet))
}
