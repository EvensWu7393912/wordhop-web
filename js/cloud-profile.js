// 网页公开版：没有档案服务器，进度只存在这台设备的浏览器里（localStorage）。
// 接口和完整版的 cloud-profile.js 一样，main.js 不用改。
import { emptyProfile, saveProfile } from './profile.js';

export function createCloudProfile({ getProfile, setProfile, status }) {
  return {
    ready: true,
    async init() { status('进度保存在这台设备的浏览器里'); },
    record() { saveProfile(getProfile()); },
    async importLocal() {},
    async reset() {
      setProfile(emptyProfile());
      saveProfile(emptyProfile());
      status('本机档案已清除');
      return true;
    },
  };
}
