using ExplodingKittens.Core.PlayerAggregate;
using ExplodingKittens.Core.PlayerAggregate.Contracts;
using ExplodingKittens.Core.TableAggregate.Contracts;
using ExplodingKittens.Core.UserAggregate;

namespace ExplodingKittens.Core.TableAggregate;

/// <inheritdoc cref="ITable"/>
internal class Table : ITable
{
    private readonly List<IPlayer> _seatedPlayers = new();

    internal Table(Guid id, ITablePreferences preferences)
    {
        Id = id;
        Preferences = preferences;
        GameId = Guid.Empty;
    }

    public Guid Id { get; }
    public ITablePreferences Preferences { get; }
    public IReadOnlyList<IPlayer> SeatedPlayers => _seatedPlayers;
    public bool HasAvailableSeat => _seatedPlayers.Count < Preferences.NumberOfPlayers + Preferences.NumberOfArtificialPlayers;
    public Guid GameId { get; set; }

    public void Join(User user)
    {
        if (_seatedPlayers.Any(p => p.Id == user.Id))
        {
            throw new InvalidOperationException("This user is already seated at the table.");
        }
        if (!HasAvailableSeat)
        {
            throw new InvalidOperationException("The table is full.");
        }
        if (GameId != Guid.Empty)
        {
            throw new InvalidOperationException("The game at this table has already started.");
        }
        _seatedPlayers.Add(new HumanPlayer(user.Id, user.UserName ?? "Unknown", user.BirthDate));
    }

    public void Leave(Guid userId)
    {
        IPlayer? player = _seatedPlayers.FirstOrDefault(p => p.Id == userId);
        if (player is null)
        {
            throw new InvalidOperationException("This user is not seated at the table.");
        }
        _seatedPlayers.Remove(player);
    }

    // Names of the computer players, in the order they join the table
    private static readonly string[] ComputerNames =
        ["West-Vlaamse Poeze", "DE Poes van Lummen", "Mustache Pussy", "The M Poes"];

    public void LetArtificialPlayersJoin(IGamePlayStrategy gamePlayStrategy)
    {
        // Only the seats reserved for computer players are filled; the other seats stay open for humans
        int computerCount = _seatedPlayers.Count(p => p is ComputerPlayer);
        while (computerCount < Preferences.NumberOfArtificialPlayers && HasAvailableSeat)
        {
            computerCount++;
            string name = computerCount <= ComputerNames.Length ? ComputerNames[computerCount - 1] : $"Computer {computerCount}";
            _seatedPlayers.Add(new ComputerPlayer(name, gamePlayStrategy));
        }
    }
}
