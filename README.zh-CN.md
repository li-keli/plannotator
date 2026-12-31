# OMP 中文版 · 迁移与回滚

[查看本分支新增的功能和使用示例](README.md)

## 从 npm 版本迁移

先退出 OMP，在普通终端操作。以下路径适用于默认用户目录；使用 XDG 或独立配置档时请改为实际插件目录。

**先备份。** 安装会替换同名包，直接改在 `node_modules` 里的内容也会被替换。备份包含整个插件目录、依赖锁和 OMP 插件设置。

```sh
backup="$HOME/.plannotator/backups/omp-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$backup" && cp -a "$HOME/.omp/plugins" "$backup/plugins"
echo "$backup"
```

确认备份成功，记下路径。插件沿用原包名，不要先卸载，以免清掉插件设置。`~/.plannotator/config.json` 保留在原处。

```sh
omp plugin install github:li-keli/plannotator#omp-release
omp plugin doctor --load-extensions
```

确认 `~/.omp/plugins/package.json` 中的 `@plannotator/pi-extension` 指向 `li-keli/plannotator` 的 `omp-release` 分支，重启 OMP。之后用 `omp plugin upgrade @plannotator/pi-extension` 更新。

## 回到某次发布

从[发布历史](https://github.com/li-keli/plannotator/commits/omp-release/)复制目标提交的完整 SHA，替换下方的 `RELEASE_SHA`。注意使用发布分支的提交，不是 `omp-zh` 的源码提交。

```sh
omp plugin install github:li-keli/plannotator#RELEASE_SHA
```

固定提交后不会跟随分支前进。要恢复正常更新，重新执行上面的 `#omp-release` 安装命令。

## 恢复迁移前的本地修改

退出 OMP。以下操作会恢复**整个插件目录**，其他插件也会回到备份时的状态。如果迁移后已改动其他插件，请勿直接整目录恢复。将 `backup` 设为之前记录的路径；当前目录会改名保留。

```sh
backup="填入之前记录的备份目录"
test -f "$backup/plugins/omp-plugins.lock.json" &&
  mv "$HOME/.omp/plugins" "$HOME/.omp/plugins.before-restore-$(date +%Y%m%d-%H%M%S)" &&
  cp -a "$backup/plugins" "$HOME/.omp/plugins"
```

恢复后重启 OMP。
