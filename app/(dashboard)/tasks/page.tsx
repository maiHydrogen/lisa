import { addTaskAction, editTaskAction } from "@/app/actions";
import { defaultDueDate, taskFormFields, taskValues } from "@/components/forms/fields";
import { FormDialog } from "@/components/forms/FormDialog";
import { MoveButtons } from "@/components/forms/MoveButtons";
import { Card, Empty, PageTitle, Tag } from "@/components/ui";
import { shortDate } from "@/lib/format";
import { taskBoard } from "@/lib/metrics";
import { loadPage, type PageProps } from "@/lib/page";
import { TASK_STATUSES } from "@/lib/writes/tasks";

const COLUMNS = { todo: "To do", doing: "Doing", done: "Done" };

export default async function Tasks(props: PageProps) {
  const { data, asOf, filters, asOfLabel } = await loadPage(props);
  const tasks = taskBoard(data, asOf, filters);
  const overdue = tasks.filter((t) => t.overdue).length;

  return (
    <>
      <PageTitle title="Tasks" subtitle={`${asOfLabel}. ${overdue} overdue. Status shows where each task is now.`} />
      <FormDialog
        primary label="New task" title="New task" fields={taskFormFields(data)}
        initial={{ due_date: defaultDueDate(data) }} action={addTaskAction}
      />
      {!tasks.length && (
        <Empty>
          No tasks yet for this view. Create one here, from a stale deal on the Pipeline page, or by confirming
          a copilot draft.
        </Empty>
      )}
      <div className="grid items-start gap-4 lg:grid-cols-3">
        {TASK_STATUSES.map((status) => {
          const inColumn = tasks.filter((t) => t.status === status);
          return (
            <Card key={status} title={`${COLUMNS[status]} (${inColumn.length})`}>
              {!inColumn.length && <p className="text-sm text-muted">No tasks.</p>}
              <ul className="space-y-3">
                {inColumn.map((task) => (
                  <li key={task.id} className="rounded border border-line p-3">
                    <p className="text-sm font-semibold">{task.title}</p>
                    <p className="mt-1 text-xs text-muted">
                      {task.owner}, due {shortDate(task.due_date)}
                      {task.linkLabel && `, ${task.linkLabel}`}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {task.overdue && (
                        <span className="rounded bg-navy px-1.5 py-0.5 text-xs text-white">Overdue</span>
                      )}
                      {task.source === "copilot" && <Tag>From copilot</Tag>}
                      <MoveButtons
                        id={task.id}
                        targets={TASK_STATUSES.filter((s) => s !== status)
                          .map((s) => ({ status: s, label: COLUMNS[s].toLowerCase() }))}
                      />
                      <FormDialog
                        label="Edit" title="Edit task" fields={taskFormFields(data, true)}
                        initial={taskValues(task)} action={editTaskAction.bind(null, task.id)}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          );
        })}
      </div>
    </>
  );
}
