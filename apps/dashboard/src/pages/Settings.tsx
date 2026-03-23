import { ApiKeySettings } from '../components/ApiKeySettings';
import { ChangePassword } from '../components/ChangePassword';
import { GithubIntegrationSettings } from '../components/GithubIntegrationSettings';

export function Settings() {
  return (
    <div className="space-y-8 pb-12 w-full text-left max-w-3xl mx-auto">
      <ChangePassword />
      <ApiKeySettings />
      <GithubIntegrationSettings />
    </div>
  );
}
