import { Bell, Plus, Trash2, Users } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import { Avatar } from '@/components/common/Avatar';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/common/Card';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { Drawer } from '@/components/common/Drawer';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/common/DropdownMenu';
import { EmptyState } from '@/components/common/EmptyState';
import { FormField } from '@/components/common/FormField';
import { Input } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { PageHeader } from '@/components/common/PageHeader';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/common/Select';
import { Skeleton } from '@/components/common/Skeleton';
import { Spinner } from '@/components/common/Spinner';
import { toast } from '@/components/common/Toast';
import { Tooltip } from '@/components/common/Tooltip';
import { ModuleErrorBoundary } from '@/components/errors/ModuleErrorBoundary';
import { LanguageToggle } from '@/components/layout/LanguageToggle';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { applyBranding } from '@/utils/applyBranding';

interface Employee {
  id: string;
  name: string;
  email: string;
  department: string;
  salary: number;
}

const employees: Employee[] = [
  {
    id: '1',
    name: 'Ayesha Khan',
    email: 'ayesha@acme.test',
    department: 'Engineering',
    salary: 420000,
  },
  { id: '2', name: 'Hamza Ali', email: 'hamza@acme.test', department: 'People', salary: 310000 },
  {
    id: '3',
    name: 'Zainab Raza',
    email: 'zainab@acme.test',
    department: 'Finance',
    salary: 280000,
  },
  {
    id: '4',
    name: 'Usman Tariq',
    email: 'usman@acme.test',
    department: 'Engineering',
    salary: 360000,
  },
];

const columns: DataTableColumn<Employee>[] = [
  {
    id: 'name',
    header: 'Name',
    accessor: (e) => e.name,
    sortable: true,
    mobile: 'title',
    cell: (e) => (
      <span className="flex items-center gap-2">
        <Avatar name={e.name} size="sm" />
        {e.name}
      </span>
    ),
  },
  { id: 'email', header: 'Email', accessor: (e) => e.email, mobile: 'subtitle' },
  { id: 'department', header: 'Department', accessor: (e) => e.department, sortable: true },
  {
    id: 'salary',
    header: 'Salary (PKR)',
    accessor: (e) => e.salary,
    sortable: true,
    align: 'end',
    cell: (e) => e.salary.toLocaleString(),
  },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-3" aria-labelledby={`sec-${title}`}>
      <h2 id={`sec-${title}`} className="text-lg font-semibold">
        {title}
      </h2>
      <div className="rounded-xl border bg-card p-4 sm:p-6">{children}</div>
    </section>
  );
}

function Bomb(): ReactNode {
  throw new Error('Widget exploded (demo)');
}

function readMock(key: string) {
  try {
    return localStorage.getItem(`workhub.mock.${key}`) ?? '';
  } catch {
    return '';
  }
}

function writeMock(key: string, value: string) {
  try {
    if (value) localStorage.setItem(`workhub.mock.${key}`, value);
    else localStorage.removeItem(`workhub.mock.${key}`);
  } catch {
    /* ignore */
  }
}

export default function UiShowcasePage() {
  const [modalOpen, setModalOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [explode, setExplode] = useState(false);
  const [tableState, setTableState] = useState<'data' | 'loading' | 'empty'>('data');
  const [forceStatus, setForceStatus] = useState(readMock('forceStatus'));
  const [delayMs, setDelayMs] = useState(readMock('delayMs'));
  const [brand, setBrand] = useState('#4f46e5');

  return (
    <div className="mx-auto grid max-w-5xl gap-10 px-4 py-8 sm:px-6">
      <PageHeader
        title="UI Kit"
        description="Every shared component. Local environment only (VITE_APP_ENV=local)."
        actions={
          <>
            <LanguageToggle />
            <ThemeToggle />
          </>
        }
      />

      <Section title="Brand colour (per-company --primary)">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm">
            Primary
            <input
              type="color"
              value={brand}
              onChange={(e) => {
                setBrand(e.target.value);
                applyBranding({ primaryColor: e.target.value, logoUrl: '' });
              }}
              className="h-9 w-14 cursor-pointer rounded border"
            />
          </label>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              applyBranding(null);
            }}
          >
            Reset
          </Button>
          <Button>Primary button</Button>
          <Badge>Badge</Badge>
        </div>
      </Section>

      <Section title="Button">
        <div className="flex flex-wrap gap-2">
          <Button>Default</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="destructive">Destructive</Button>
          <Button variant="link">Link</Button>
          <Button loading>Saving</Button>
          <Button disabled>Disabled</Button>
          <Button size="sm">
            <Plus aria-hidden /> Small
          </Button>
          <Button size="lg">Large</Button>
          <Button size="icon" aria-label="Notifications">
            <Bell aria-hidden />
          </Button>
        </div>
      </Section>

      <Section title="Input, Select, FormField">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Full name" hint="As shown on payslips">
            <Input placeholder="Ayesha Khan" />
          </FormField>
          <FormField label="Email" error="Enter a valid email address">
            <Input type="email" defaultValue="not-an-email" />
          </FormField>
          <div className="grid gap-1.5">
            <span className="text-sm font-medium">Department</span>
            <Select defaultValue="eng">
              <SelectTrigger aria-label="Department">
                <SelectValue placeholder="Choose…" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="eng">Engineering</SelectItem>
                <SelectItem value="people">People</SelectItem>
                <SelectItem value="finance">Finance</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <FormField label="Disabled">
            <Input disabled value="Read only" readOnly />
          </FormField>
        </div>
      </Section>

      <Section title="Modal, Drawer, ConfirmDialog, DropdownMenu, Tooltip, Toast">
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => {
              setModalOpen(true);
            }}
          >
            Open modal
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              setDrawerOpen(true);
            }}
          >
            Open drawer
          </Button>
          <Button
            variant="destructive"
            onClick={() => {
              setConfirmOpen(true);
            }}
          >
            <Trash2 aria-hidden /> Delete…
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">Menu</Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem>Edit</DropdownMenuItem>
              <DropdownMenuItem>Duplicate</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem destructive>Archive</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Tooltip content="Helpful hint" side="top">
            <Button variant="ghost">Hover me</Button>
          </Tooltip>
          <Button variant="secondary" onClick={() => toast.success('Saved successfully')}>
            Toast success
          </Button>
          <Button
            variant="secondary"
            onClick={() => toast.error('Could not save', { description: 'Error 500' })}
          >
            Toast error
          </Button>
        </div>
        <Modal
          open={modalOpen}
          onOpenChange={setModalOpen}
          title="Invite team member"
          description="They'll get an email to join your company."
          footer={
            <>
              <Button
                variant="outline"
                onClick={() => {
                  setModalOpen(false);
                }}
              >
                Cancel
              </Button>
              <Button
                onClick={() => {
                  setModalOpen(false);
                }}
              >
                Send invite
              </Button>
            </>
          }
        >
          <FormField label="Email">
            <Input type="email" placeholder="name@company.com" />
          </FormField>
        </Modal>
        <Drawer
          open={drawerOpen}
          onOpenChange={setDrawerOpen}
          title="Filters"
          description="Narrow down the list"
          footer={
            <Button
              className="w-full"
              onClick={() => {
                setDrawerOpen(false);
              }}
            >
              Apply
            </Button>
          }
        >
          <p className="text-sm text-muted-foreground">Drawer content.</p>
        </Drawer>
        <ConfirmDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          destructive
          title="Delete employee?"
          description="This permanently removes the employee and their history."
          confirmLabel="Delete"
          onConfirm={() => {
            toast.success('Deleted');
          }}
        />
      </Section>

      <Section title="Badge, Avatar, Spinner, Skeleton">
        <div className="grid gap-4">
          <div className="flex flex-wrap gap-2">
            <Badge>Default</Badge>
            <Badge variant="secondary">Secondary</Badge>
            <Badge variant="outline">Outline</Badge>
            <Badge variant="success">Active</Badge>
            <Badge variant="warning">Trial</Badge>
            <Badge variant="destructive">Suspended</Badge>
          </div>
          <div className="flex items-center gap-3">
            <Avatar name="Ayesha Khan" size="sm" />
            <Avatar name="Hamza Ali" />
            <Avatar name="Zainab" size="lg" />
            <Spinner />
          </div>
          <div className="grid gap-2">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-24 w-full" />
          </div>
        </div>
      </Section>

      <Section title="Card, EmptyState">
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Headcount</CardTitle>
              <CardDescription>Active employees this month</CardDescription>
            </CardHeader>
            <CardContent className="text-3xl font-semibold">248</CardContent>
            <CardFooter>
              <Button size="sm" variant="outline">
                View all
              </Button>
            </CardFooter>
          </Card>
          <EmptyState
            icon={Users}
            title="No team members yet"
            description="Invite your first colleague to get started."
            action={
              <Button size="sm">
                <Plus aria-hidden /> Invite
              </Button>
            }
          />
        </div>
      </Section>

      <Section title="DataTable (resize below 640px for the card list)">
        <div className="mb-3 flex gap-2">
          {(['data', 'loading', 'empty'] as const).map((s) => (
            <Button
              key={s}
              size="sm"
              variant={tableState === s ? 'default' : 'outline'}
              onClick={() => {
                setTableState(s);
              }}
            >
              {s}
            </Button>
          ))}
        </div>
        <DataTable
          data={tableState === 'empty' ? [] : employees}
          loading={tableState === 'loading'}
          columns={columns}
          getRowId={(e) => e.id}
          caption="Employees"
          emptyTitle="No employees match"
        />
      </Section>

      <Section title="ModuleErrorBoundary">
        <div className="grid gap-3">
          <Button
            variant="outline"
            className="w-fit"
            onClick={() => {
              setExplode(true);
            }}
          >
            Crash the widget
          </Button>
          <ModuleErrorBoundary
            name="dev.demo-widget"
            onRetry={() => {
              setExplode(false);
            }}
          >
            {explode ? (
              <Bomb />
            ) : (
              <p className="text-sm text-muted-foreground">Widget is healthy.</p>
            )}
          </ModuleErrorBoundary>
        </div>
      </Section>

      <Section title="Mock API controls (MSW)">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Force status on every non-auth request"
            hint="e.g. 403, 422, 500. Empty = off"
          >
            <Input
              value={forceStatus}
              inputMode="numeric"
              onChange={(e) => {
                setForceStatus(e.target.value);
                writeMock('forceStatus', e.target.value);
              }}
            />
          </FormField>
          <FormField label="Network delay (ms)" hint="Empty = realistic random delay">
            <Input
              value={delayMs}
              inputMode="numeric"
              onChange={(e) => {
                setDelayMs(e.target.value);
                writeMock('delayMs', e.target.value);
              }}
            />
          </FormField>
        </div>
      </Section>
    </div>
  );
}
