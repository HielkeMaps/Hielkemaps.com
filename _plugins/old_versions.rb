# Builds the list on /old-versions automatically.
#
# Every time the maps move to a new Minecraft version (the `java-version:` of most maps in
# _maps/ changes), the commit right before that update still has the previous version's
# downloads. That commit is linked on the page, so updating the maps is all it takes.
#
# _data/old_versions.yml holds the older versions by hand (and can pin or fix any version).
# Each version gets a direct download link for every map zip that was in downloads/ back then.
# Needs the full git history, so the GitHub workflow checks out with fetch-depth: 0.

require "open3"
require "erb"

module HielkeMaps
  class OldVersions < Jekyll::Generator
    safe true
    priority :low

    REPO = "https://github.com/HielkeMaps/Hielkemaps.com".freeze
    RAW = "https://raw.githubusercontent.com/HielkeMaps/Hielkemaps.com".freeze
    # Zips changed this long before the java-version bump belong to the same update.
    UPDATE_WINDOW = 3 * 24 * 60 * 60

    def generate(site)
      manual = Array(site.data["old_versions"]).map { |v| v.merge("version" => v["version"].to_s) }
      newest_manual = manual.map { |v| v["version"] }.max_by { |v| key(v) }
      since = manual.find { |v| v["version"] == newest_manual }&.dig("url").to_s[%r{/tree/(\h{7,40})}, 1]
      auto = detect(site.source, since)

      # Only add detected versions that are newer than the hand-made list.
      extra = auto.reject do |v|
        manual.any? { |m| m["version"] == v["version"] } ||
          (newest_manual && (key(v["version"]) <=> key(newest_manual)) <= 0)
      end

      list = (manual + extra).sort_by { |v| key(v["version"]) }.reverse
      list.each { |v| add_files(site.source, v) }
      site.data["old_versions"] = list
    rescue StandardError => e
      Jekyll.logger.warn "Old versions:", "could not read git history (#{e.message})"
    end

    private

    # Lists the maps that were on that version back then (a map like Arrow Fight can stay on an
    # older version), each with a direct download link to its zip at that commit.
    def add_files(dir, entry)
      sha = entry["url"].to_s[%r{/tree/(\h{7,40})}, 1]
      return unless sha

      zips = git(dir, "ls-tree", "--name-only", sha, "downloads/").lines.map(&:strip)
      maps = Hash.new { |h, k| h[k] = {} }
      git(dir, "grep", "--full-name", "-e", "^java:", "-e", "^java-version:", "-e", "^java-rp:",
          sha, "--", "_maps").each_line do |l|
        _rev, path, field = l.split(":", 3)
        k, v = field.split(":", 2)
        maps[path][k] = v.to_s.strip.delete(%q("'))
      end

      files = []
      maps.values.select { |m| m["java-version"] == entry["version"] }.each do |m|
        [m["java"], m["java-rp"]].compact.each do |download|
          path = download.sub(%r{\A/}, "")
          next unless zips.include?(path)
          files << File.basename(path).delete_suffix(".zip")
        end
      end
      # each resource pack right after its map
      files.sort_by! { |n| [n.sub(/ Resource Pack\z/, ""), n.end_with?("Resource Pack") ? 1 : 0] }
      return if files.empty?

      entry["maps"] = files.count { |n| !n.end_with?("Resource Pack") }
      entry["files"] = files.map do |n|
        { "name" => n, "url" => "#{RAW}/#{sha}/downloads/#{ERB::Util.url_encode(n)}.zip" }
      end
    rescue StandardError
      # commit not in this clone: the page falls back to the GitHub folder link
    end

    def key(version)
      version.to_s.scan(/\d+/).map(&:to_i)
    end

    def git(dir, *args)
      out, status = Open3.capture2("git", "-C", dir, *args)
      raise "git #{args.first} failed" unless status.success?
      out.force_encoding("UTF-8").scrub
    end

    # since: a commit to start from (the newest hand-made entry), so old history isn't scanned.
    def detect(dir, since = nil)
      if git(dir, "rev-parse", "--is-shallow-repository").strip == "true"
        Jekyll.logger.warn "Old versions:", "shallow git clone, only showing _data/old_versions.yml"
        return []
      end

      # Main-line commits, oldest first, so we can find the commit before any other.
      line = git(dir, "rev-list", "--first-parent", "--reverse", "HEAD").split
      index = line.each_with_index.to_h

      # Commits that changed a map zip (not community maps), with their time.
      zips = git(dir, "log", "--first-parent", "--format=%H %ct", "--", ":(glob)downloads/*.zip")
             .lines.map { |l| sha, t = l.split; [sha, t.to_i] }

      # Replay the java-version of every map file through history.
      state = {}
      range = ["HEAD"]
      if since && (since = (git(dir, "rev-parse", "--verify", "--quiet", "#{since}^{commit}").strip rescue nil))
        git(dir, "grep", "-e", "^java-version:", since, "--", "_maps").each_line do |l|
          _rev, path, value = l.split(":", 3)
          state[path] = value.sub("java-version:", "").strip.delete(%q("'))
        end
        range = ["#{since}..HEAD"]
      end
      current = state.values.tally.max_by { |v, n| [n, key(v)] }&.first
      changes = [] # [commit, time, old version, new version]
      sha = time = file = nil
      log = git(dir, "log", "--first-parent", "--reverse", "--no-renames", "-p", "--unified=0",
                "--format=@@commit %H %ct", *range, "--", "_maps")
      flush = lambda do
        next unless sha
        counts = state.values.tally
        mode = counts.max_by { |v, n| [n, key(v)] }&.first
        changes << [sha, time, current, mode] if current && mode && mode != current
        current = mode if mode
      end
      old_path = nil
      log.each_line do |l|
        if l.start_with?("@@commit ")
          flush.call
          _, sha, t = l.split
          time = t.to_i
        elsif l.start_with?("--- ")
          old_path = l[4..].strip.sub(%r{\Aa/}, "")
        elsif l.start_with?("+++ ")
          path = l[4..].strip
          if path == "/dev/null"
            state.delete(old_path) # map file removed
            file = nil
          else
            file = path.sub(%r{\Ab/}, "")
          end
        elsif file && (m = l.match(/\A\+java-version:\s*["']?([^"'\s]+)/))
          state[file] = m[1]
        end
      end
      flush.call

      changes.map do |commit, t, old_version, _new|
        # The update may have started with a few zip commits just before the version bump.
        first = zips.select { |z, zt| index[z] && index[z] <= index[commit] && zt >= t - UPDATE_WINDOW }
                    .map(&:first).min_by { |z| index[z] } || commit
        first = commit if index[commit] < index[first]
        before = line[index[first] - 1]
        { "version" => old_version, "url" => "#{REPO}/tree/#{before}/downloads", "auto" => true }
      end.reverse.uniq { |v| v["version"] }
    end
  end
end
