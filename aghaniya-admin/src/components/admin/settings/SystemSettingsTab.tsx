import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { child, get, ref, update } from 'firebase/database';
import { Layers, Save, Settings2, Shield, Users } from 'lucide-react';
import { FormActions, FormField } from '@/components/shared';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  NativeSelect,
  Switch,
} from '@/components/ui';
import { useBrand } from '@/hooks/useBrand';
import { useToast } from '@/hooks/useToast';
import { DEFAULT_BRAND_SYSTEM_SETTINGS, type BrandSystemSettings } from '@/lib/brands';
import { getDatabaseInstance } from '@/lib/firebase';

export function SystemSettingsTab() {
  const toast = useToast();
  const { brands, activeBrandId } = useBrand();
  const [searchParams] = useSearchParams();

  const initialBrand =
    searchParams.get('brandId') || (activeBrandId !== 'all' ? activeBrandId : '') || '';
  const [selectedBrandId, setSelectedBrandId] = useState<string>(initialBrand || 'global');

  useEffect(() => {
    const qBrand = searchParams.get('brandId');
    if (queryHasBrand(qBrand, brands)) {
      setSelectedBrandId(qBrand!);
    } else if (brands.length > 0 && selectedBrandId === 'global') {
      const preferred =
        activeBrandId !== 'all' && brands.some((b) => b.id === activeBrandId)
          ? activeBrandId
          : brands[0].id;
      setSelectedBrandId(preferred);
    }
  }, [searchParams, brands, activeBrandId, selectedBrandId]);

  const selectedBrand = useMemo(
    () => brands.find((b) => b.id === selectedBrandId) || null,
    [brands, selectedBrandId]
  );

  const [systemSettings, setSystemSettings] = useState<BrandSystemSettings>(
    DEFAULT_BRAND_SYSTEM_SETTINGS
  );
  const [brandAdminCount, setBrandAdminCount] = useState<number>(0);
  const [brandAgentCount, setBrandAgentCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadBrandSystemSettings = useCallback(async () => {
    const db = getDatabaseInstance();
    if (!db) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const isScoped = Boolean(selectedBrandId && selectedBrandId !== 'global');
      const path = isScoped ? `brands/${selectedBrandId}/systemSettings` : 'settings/system';

      const [settingsSnap, agentsSnap, adminsSnap] = await Promise.all([
        get(child(ref(db), path)),
        get(ref(db, 'agents')),
        get(ref(db, 'adminUsers')),
      ]);

      if (settingsSnap.exists()) {
        const val = settingsSnap.val() as Partial<BrandSystemSettings>;
        setSystemSettings({
          enableAdminLimit:
            val.enableAdminLimit ?? DEFAULT_BRAND_SYSTEM_SETTINGS.enableAdminLimit,
          maxAdmins: val.maxAdmins ?? DEFAULT_BRAND_SYSTEM_SETTINGS.maxAdmins,
          enableAgentLimit:
            val.enableAgentLimit ?? DEFAULT_BRAND_SYSTEM_SETTINGS.enableAgentLimit,
          maxAgents: val.maxAgents ?? DEFAULT_BRAND_SYSTEM_SETTINGS.maxAgents,
          updatedAt: val.updatedAt,
        });
      } else {
        setSystemSettings(DEFAULT_BRAND_SYSTEM_SETTINGS);
      }

      let agentCount = 0;
      if (agentsSnap.exists()) {
        agentsSnap.forEach((childSnap) => {
          const d = childSnap.val() as { brandId?: string };
          if (!isScoped || d.brandId === selectedBrandId) {
            agentCount++;
          }
        });
      }
      setBrandAgentCount(agentCount);

      let adminCount = 0;
      if (adminsSnap.exists()) {
        adminsSnap.forEach((childSnap) => {
          const d = childSnap.val() as { brandId?: string };
          if (!isScoped || d.brandId === selectedBrandId) {
            adminCount++;
          }
        });
      }
      setBrandAdminCount(adminCount);
    } catch (err) {
      console.error('Failed to load brand system configuration:', err);
      toast.error('Failed to load system configuration');
    } finally {
      setLoading(false);
    }
  }, [selectedBrandId, toast]);

  useEffect(() => {
    void loadBrandSystemSettings();
  }, [loadBrandSystemSettings]);

  const handleSave = async () => {
    const db = getDatabaseInstance();
    if (!db) return;

    const isScoped = Boolean(selectedBrandId && selectedBrandId !== 'global');
    const path = isScoped ? `brands/${selectedBrandId}/systemSettings` : 'settings/system';

    setSaving(true);
    try {
      const payload: BrandSystemSettings = {
        enableAdminLimit: systemSettings.enableAdminLimit,
        maxAdmins: Math.max(
          1,
          Number(systemSettings.maxAdmins) || DEFAULT_BRAND_SYSTEM_SETTINGS.maxAdmins
        ),
        enableAgentLimit: systemSettings.enableAgentLimit,
        maxAgents: Math.max(
          1,
          Number(systemSettings.maxAgents) || DEFAULT_BRAND_SYSTEM_SETTINGS.maxAgents
        ),
        updatedAt: new Date().toISOString(),
      };
      await update(child(ref(db), path), payload);
      setSystemSettings(payload);
      toast.success(
        selectedBrand
          ? `System quotas saved for ${selectedBrand.name}`
          : 'Global system settings saved'
      );
    } catch (err) {
      console.error('Error saving system settings:', err);
      toast.error('Failed to save system configuration');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader className="border-b border-border pb-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Settings2 className="h-4 w-4 text-primary" />
              System Configuration
            </CardTitle>
            <CardDescription>
              Configure admin and agent creation quotas separately per brand.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <Badge variant="neutral">
              <Shield className="h-3.5 w-3.5" />
              {brandAdminCount} admin{brandAdminCount === 1 ? '' : 's'}
            </Badge>
            <Badge variant="neutral">
              <Users className="h-3.5 w-3.5" />
              {brandAgentCount} {selectedBrand ? `in ${selectedBrand.code}` : 'total'} agent{brandAgentCount === 1 ? '' : 's'}
            </Badge>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-6 space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between rounded-lg border border-border bg-muted/30 p-4">
          <FormField
            label="Target Brand"
            htmlFor="system-brand-select"
            description="Quotas saved here apply specifically to the selected brand."
            className="w-full sm:max-w-md"
          >
            <NativeSelect
              id="system-brand-select"
              value={selectedBrandId}
              onChange={(e) => setSelectedBrandId(e.target.value)}
            >
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.code}) — {b.status}
                </option>
              ))}
              <option value="global">Global / Legacy Default</option>
            </NativeSelect>
          </FormField>

          <Button variant="outline" size="sm" asChild>
            <Link to="/brands">
              <Layers className="h-4 w-4" />
              Manage Brands
            </Link>
          </Button>
        </div>

        {loading ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Loading brand system limits...
          </p>
        ) : (
          <div className="space-y-6">
            <div className="space-y-4 rounded-lg border border-border p-4">
              <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 p-4">
                <div className="space-y-0.5">
                  <Label htmlFor="enable-admin-limit">Enable Admin Creation Limit</Label>
                  <p className="text-xs text-muted-foreground">
                    Prevent Brand Admins from creating admin users beyond the cap for{' '}
                    {selectedBrand ? selectedBrand.name : 'this scope'} (default: 3).
                  </p>
                </div>
                <Switch
                  id="enable-admin-limit"
                  checked={systemSettings.enableAdminLimit}
                  onCheckedChange={(checked) =>
                    setSystemSettings({ ...systemSettings, enableAdminLimit: checked })
                  }
                />
              </div>

              <FormField
                label="Maximum Number of Admins"
                htmlFor="max-admins"
                description={`Brand Admins in ${selectedBrand ? selectedBrand.name : 'this workspace'} will not be able to create more than this number of admins.`}
                className="max-w-sm"
              >
                <Input
                  id="max-admins"
                  type="number"
                  min={1}
                  max={1000}
                  value={systemSettings.maxAdmins}
                  disabled={!systemSettings.enableAdminLimit}
                  onChange={(e) =>
                    setSystemSettings({
                      ...systemSettings,
                      maxAdmins: parseInt(e.target.value, 10) || 0,
                    })
                  }
                />
              </FormField>
            </div>

            <div className="space-y-4 rounded-lg border border-border p-4">
              <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 p-4">
                <div className="space-y-0.5">
                  <Label htmlFor="enable-agent-limit">Enable Agent Creation Limit</Label>
                  <p className="text-xs text-muted-foreground">
                    Prevent non-SuperAdmin users from creating agents beyond the cap for{' '}
                    {selectedBrand ? selectedBrand.name : 'this scope'}.
                  </p>
                </div>
                <Switch
                  id="enable-agent-limit"
                  checked={systemSettings.enableAgentLimit}
                  onCheckedChange={(checked) =>
                    setSystemSettings({ ...systemSettings, enableAgentLimit: checked })
                  }
                />
              </div>

              <FormField
                label="Maximum Number of Agents"
                htmlFor="max-agents"
                description={`Admins in ${selectedBrand ? selectedBrand.name : 'this workspace'} will not be able to create more than this number of agents.`}
                className="max-w-sm"
              >
                <Input
                  id="max-agents"
                  type="number"
                  min={1}
                  max={10000}
                  value={systemSettings.maxAgents}
                  disabled={!systemSettings.enableAgentLimit}
                  onChange={(e) =>
                    setSystemSettings({
                      ...systemSettings,
                      maxAgents: parseInt(e.target.value, 10) || 0,
                    })
                  }
                />
              </FormField>
            </div>

            <FormActions>
              <Button loading={saving} onClick={() => void handleSave()}>
                <Save className="h-4 w-4" />
                Save {selectedBrand ? `${selectedBrand.name} ` : ''}System Settings
              </Button>
            </FormActions>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function queryHasBrand(qBrand: string | null, brands: Array<{ id: string }>): boolean {
  return Boolean(qBrand && brands.some((b) => b.id === qBrand));
}
