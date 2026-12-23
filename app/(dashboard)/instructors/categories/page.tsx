export const dynamic = "force-dynamic";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/page-header";
import { getSessionUser } from "@/lib/auth";
import { canManageInstructorCategories } from "@/lib/auth/guards";
import { listCategories } from "@/lib/instructor-management/store";
import { addCategoryAction, deleteCategoryAction, setCategoryActiveAction, updateCategoryAction } from "../actions";

export default async function InstructorCategoriesPage() {
  const [user, categories] = await Promise.all([getSessionUser(), listCategories()]);
  const canManage = Boolean(user && canManageInstructorCategories(user.role));
  return (
    <div className="space-y-6">
      <PageHeader title="Instructor categories" description="Categories can be added, renamed, activated, and deactivated. A category already used by an instructor is deactivated, not deleted." />
      {canManage ? (
        <form action={addCategoryAction} className="flex max-w-xl gap-2">
          <Input name="name" placeholder="Category name" required />
          <Button type="submit">Add</Button>
        </form>
      ) : null}
      <Card>
        <CardHeader><CardTitle>Categories</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {categories.map((item) => (
            <div key={item.id} className="flex flex-wrap items-center gap-2 border-b pb-3">
              <p className="min-w-40 text-sm font-medium">{item.name}{item.isActive ? "" : " · inactive"}</p>
              {canManage ? (
                <>
                  <form action={updateCategoryAction} className="flex gap-2">
                    <input type="hidden" name="id" value={item.id} />
                    <input type="hidden" name="previous" value={item.name} />
                    <Input name="name" defaultValue={item.name} className="h-8" />
                    <Button type="submit" size="sm" variant="outline">Rename</Button>
                  </form>
                  <form action={setCategoryActiveAction}>
                    <input type="hidden" name="id" value={item.id} />
                    <input type="hidden" name="active" value={item.isActive ? "0" : "1"} />
                    <Button type="submit" size="sm" variant="outline">{item.isActive ? "Deactivate" : "Activate"}</Button>
                  </form>
                  <form action={deleteCategoryAction}>
                    <input type="hidden" name="id" value={item.id} />
                    <Button type="submit" size="sm" variant="ghost">Delete if unused</Button>
                  </form>
                </>
              ) : null}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
